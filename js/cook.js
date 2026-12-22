/* 親子集點 — 我的餐廳 3b：開店前的做菜小遊戲（烤肉、蛋糕、章魚燒）（2026-12-21；docs/earth/RESTO_COOK_ART_PROMPTS.md、MY_RESTAURANT_PLAN.md）
 * 家長 12-21：開店前一次做好。每道菜玩一次做菜遊戲，做出要賣的份數；營業時只送餐、收錢。
 * 孩子親手做一份（一串烤串、一個蛋糕、一盤章魚燒），其他份數由小莉照孩子的做法做好（份數多時不會玩太久）。
 * 玩法和料理教室、珍珠奶茶一樣：點東西再點位置，或直接拖過去；做錯只給提示，不扣分、不重來、不會失敗。
 * 每一步做完自動打勾（下方食譜隨時看得到）；太久沒翻面只會冒煙提醒。
 * 場景沿用料理教室的特寫（備料檯 zoom_prep、瓦斯爐＋烤箱 zoom_stove）；新圖在 images/earth/cook/（不放 SHELL）。
 * app.js 呼叫 CGPCook(A) 時把共用工具傳進來（A：toast、h、talkSeq）。
 * 2026-12-22 家長：烤肉切材料改版（盒裝雞肉點一下打開、移到生肉砧板並去骨；紅色肉刀＋生肉砧板、綠色菜刀＋蔬菜砧板；拿刀沿白色虛線往下劃，雞肉 3 刀、蘑菇 2 刀、花椰菜 2 刀；docs/earth/BBQ_CUT_ART_PROMPTS.md）；
 *   章魚燒加「刷油」（燒熱烤盤後，刷子沾油碗的油，刷 9 個洞；RESTO_COOK_ART_PROMPTS.md 第五節）。
 *   家長 12-22：所有料理切的過程都比照蔬菜湯 → 章魚燒切章魚也改成紅色肉刀＋生肉砧板、沿虛線往下劃 4 刀。 */
(function () {
  'use strict';

  window.CGPCook = function (A) {
    var h = A.h, talkSeq = A.talkSeq;
    var C = 'images/earth/cook/', K = 'images/earth/kitchen/', T = 'images/earth/trip/', M = 'images/earth/market/', R = 'images/earth/resto/', NPC = 'images/earth/npc/';
    var XL = function (k) { return { who: '小莉', img: NPC + 'xiaoli_' + k + '.webp' }; };
    function L(w, text) { return Object.assign({}, w, { text: text }); }
    function fast() { return window.__cgpCookFast ? 0.05 : 1; }

    /** 道具（托盤上的東西） */
    var ITEM = {
      knifeM: { name: '肉刀', src: C + 'knife_meat.webp' }, knifeV: { name: '菜刀', src: C + 'knife_veg.webp' }, brush: { name: '刷子', src: C + 'oil_brush.webp' }, chicken: { name: '雞肉', src: M + 'item_chicken.webp' }, broccoli: { name: '花椰菜', src: M + 'item_broccoli.webp' },
      mushroom: { name: '蘑菇', src: M + 'item_mushroom.webp' }, spice: { name: '火山香料', src: C + 'spice_jar.webp' }, tongs: { name: '夾子', src: T + 'tongs.webp' },
      egg: { name: '雞蛋', src: M + 'item_egg.webp' }, milk: { name: '牛奶', src: T + 'milk_bottle2.webp' }, flour: { name: '麵粉', src: M + 'item_flour.webp' },
      whisk: { name: '打蛋器', src: C + 'whisk.webp' }, bowl: { name: '麵糊碗', src: C + 'bowl_batter.webp' }, pan: { name: '烤模', src: C + 'cake_pan_batter.webp' },
      mitt: { name: '隔熱手套', src: C + 'oven_mitt.webp' }, cream: { name: '鮮奶油', src: C + 'piping_bag.webp' }, nut: { name: '榛果', src: T + 'hazelnuts.webp' },
      jug: { name: '麵糊壺', src: C + 'batter_jug.webp' }, octo: { name: '章魚塊', src: C + 'octo_bits.webp' }, picks: { name: '竹籤', src: C + 'tk_picks.webp' }
    };
    var DISH = {
      bbq: { name: '火燒石板烤肉', icon: '🔥', unit: '串', dish: R + 'dish_stone_bbq.webp',
        steps: [{ icon: '🔪', name: '切材料' }, { icon: '🍢', name: '串竹籤' }, { icon: '🌶️', name: '撒香料' }, { icon: '🔥', name: '燒熱岩板', short: '燒熱' }, { icon: '🔄', name: '烤兩面' }, { icon: '🍽️', name: '裝盤' }] },
      cake: { name: '森林榛果蛋糕', icon: '🌰', unit: '片', dish: R + 'dish_hazelnut_cake.webp',
        steps: [{ icon: '🥚', name: '打蛋' }, { icon: '🥛', name: '加牛奶麵粉', short: '加料' }, { icon: '🌀', name: '攪拌' }, { icon: '🫗', name: '倒進烤模', short: '倒模' }, { icon: '♨️', name: '烤蛋糕', short: '烤' }, { icon: '🍽️', name: '倒到盤子', short: '倒盤' }, { icon: '🍰', name: '裝飾' }] },
      tako: { name: '深海章魚燒', icon: '🐙', unit: '份', dish: R + 'dish_takoyaki.webp',
        steps: [{ icon: '🔪', name: '切章魚' }, { icon: '🥣', name: '調麵糊' }, { icon: '🔥', name: '燒熱烤盤', short: '燒熱' }, { icon: '🖌️', name: '刷油' }, { icon: '🫗', name: '倒麵糊' }, { icon: '🐙', name: '放章魚' }, { icon: '🔄', name: '翻面' }, { icon: '🛶', name: '裝盤' }] }
    };
    /** 章魚燒烤盤 9 個洞在 tk_pan.webp（512×368）上的中心（%）；洞的直徑約圖寬 18% */
    var HOLE_X = [15.8, 36.3, 57.1], HOLE_Y = [12.8, 41.3, 69.7], HOLE_D = 18;

    var CSS = [
      '#cook{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#6a3a26;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#cook .ck-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#cook .ck-top h2{flex:1;margin:0;font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '#cook .ck-step{flex:none;font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22;white-space:nowrap}',
      '#cook .ck-exit{padding:4px 12px;font-size:14px}',
      '#cook .ck-stage{position:relative;flex:none;align-self:center;aspect-ratio:1080/1350;width:min(calc(100% - 16px),calc((100dvh - 266px) * .8));border-radius:18px;overflow:hidden;background:#d98a5c center/100% 100% no-repeat}',
      '#cook .ck-o{position:absolute;transform:translate(-50%,-50%);pointer-events:none}',
      '#cook .ck-o>img{display:block;width:100%;filter:drop-shadow(0 3px 3px #0005)}',
      '#cook .ck-o>img.ck-over{position:absolute;left:0;top:0;filter:none;transition:opacity .3s}',
      '#cook .ck-o.new{animation:ckPop .4s ease-out}',
      '#cook .ck-o.hop{animation:ckHop .45s ease-out}',
      '#cook .ck-o .ck-n{position:absolute;right:-4%;top:-6%;min-width:calc(var(--u) * 7);padding:0 calc(var(--u) * 1.2);border-radius:99px;background:#fff8ec;color:#a04a12;font-size:calc(var(--u) * 3.8);text-align:center;box-shadow:0 2px 4px #0005}',
      '#cook .ck-t{position:absolute;z-index:4;transform:translate(-50%,-50%);border:3px dashed transparent;border-radius:14px;background:none;padding:0;font:inherit}',
      '#cook .ck-t.can{border-color:#fff;background:#ffffff30}',
      '#cook .ck-t.want{border-color:#ffd23f;animation:ckWant 1s ease-in-out infinite alternate}',
      '#cook .ck-t.round{border-radius:50%}',
      // 2026-12-22 烤肉切材料：白色虛線（拿刀沿虛線往下劃；比照料理教室 kitchen.js）
      '#cook .ck-t.cut,#cook .ck-t.cut.can,#cook .ck-t.cut.want{border-color:transparent;background:none;box-shadow:none;animation:none;border-radius:0}',
      '#cook .ck-t.cut::before{content:"";position:absolute;left:50%;top:0;bottom:0;border-left:calc(var(--u) * .9) dashed #fff;transform:translateX(-50%);filter:drop-shadow(0 0 2px #0008);animation:ckBlink .6s ease-in-out infinite alternate}',
      '#cook .ck-o>img.ck-seg{position:absolute;left:0;top:0;transition:transform .25s}',
      '#cook .ck-oil{position:absolute;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 34% 30%,#fffc 0,#ffe7a0cc 18%,#e8a93a88 45%,#e8a93a00 72%);pointer-events:none}',
      '#cook .ck-bar{position:absolute;z-index:7;left:18%;right:18%;top:8%;height:calc(var(--u) * 6);border-radius:99px;background:#fff8ec;box-shadow:0 2px 6px #0005;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:calc(var(--u) * 3.6)}',
      '#cook .ck-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#ffb347,#ff7a1a);transition:width .2s linear}',
      '#cook .ck-bar.mix i{background:linear-gradient(90deg,#fff0b0,#f3c94a)}',
      '#cook .ck-bar span{position:relative}',
      '#cook .ck-seq{position:absolute;z-index:6;left:8%;right:8%;top:5%;display:flex;justify-content:center;gap:calc(var(--u) * 1.4)}',
      '#cook .ck-seq b{width:calc(var(--u) * 10);height:calc(var(--u) * 10);border-radius:50%;background:#fff8ec88;border:2px dashed #fff;display:grid;place-items:center;font-size:calc(var(--u) * 5.4)}',
      '#cook .ck-seq b.on{background:#fff8ec;border-style:solid}#cook .ck-seq b.next{border-color:#ffd23f;box-shadow:0 0 0 3px #ffd23f88}',
      '#cook .ck-glow{position:absolute;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse,#ff7a1a88 0,#ff4a1044 45%,#ff4a1000 70%);filter:blur(4px);animation:ckGlow .6s ease-in-out infinite alternate;pointer-events:none}',
      '#cook .ck-smoke{position:absolute;z-index:6;width:calc(var(--u) * 9);height:calc(var(--u) * 9);border-radius:50%;background:#e8e2dccc;filter:blur(calc(var(--u) * 1.6));pointer-events:none;animation:ckSteam 1.8s ease-out infinite}',
      '#cook .ck-lump{position:absolute;width:7%;height:5%;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fffdf2,#efe3c2);box-shadow:0 1px 2px #0003;transition:opacity .3s}',
      '#cook .ck-flake{position:absolute;width:2.2%;height:1.6%;border-radius:40%;background:#d8381c;transform:rotate(var(--r))}',
      '#cook .ck-cream{position:absolute;width:15%;aspect-ratio:1;transform:translate(-50%,-62%);border-radius:50% 50% 46% 46%;background:radial-gradient(circle at 40% 30%,#fff,#fff6e4 55%,#ead9b8);box-shadow:0 2px 3px #0003}',
      '#cook .ck-cream img{position:absolute;left:5%;top:-30%;width:90%}',
      '#cook .ck-batter{position:absolute;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff6cf,#f3d983 70%,#e1bd5c);box-shadow:inset 0 2px 4px #0002}',
      '#cook .ck-ball{position:absolute;transform:translate(-50%,-50%)}',
      '#cook .ck-ball img{display:block;width:100%;transition:opacity .3s}',
      '#cook .ck-ball.ok{filter:drop-shadow(0 0 5px #ffd23f)}',
      '#cook .ck-oven{position:absolute;left:50%;top:80.5%;width:22%;height:8%;transform:translate(-50%,-50%);border-radius:8px;background:radial-gradient(ellipse,#ffb347cc,#ff7a1a55 60%,#ff7a1a00);animation:ckGlow .7s ease-in-out infinite alternate;pointer-events:none}',
      '#cook .ck-bench{position:relative;margin:6px 10px 0;border-radius:16px;background:#8a5a3a;box-shadow:inset 0 3px 0 #ffffff33}',
      '#cook .ck-tray{display:flex;align-items:center;gap:6px;min-height:74px;padding:6px 8px;overflow-x:auto}',
      '#cook .ck-tip{position:absolute;inset:0;display:flex;align-items:center;margin:0;padding:4px 14px;color:#fff8ec;font-size:17px;line-height:1.35;pointer-events:none}',
      '#cook .ck-tip.warn{color:#ffe08a}',
      '#cook .ck-bench.has .ck-tip{display:none}',
      '#cook .ck-bench.has .ck-tip.pop{display:block;inset:auto 6px calc(100% + 8px) 6px;z-index:9;padding:8px 12px;border-radius:14px;background:#fff8ec;color:#4a2d1c;font-size:15px;box-shadow:0 4px 12px #0006;animation:ckTipIn .25s ease-out}',
      '#cook .ck-bench.has .ck-tip.pop.warn{background:#ffe2d6;color:#9a3a22}',
      '#cook .ck-ti{position:relative;flex:none;width:64px;height:62px;border:none;border-radius:12px;background:#fff8ec;font:inherit;font-size:11px;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#4a2d1c;touch-action:none}',
      '#cook .ck-ti img{width:42px;height:42px;object-fit:contain;pointer-events:none}',
      '#cook .ck-ti.pick{outline:4px solid #ffd23f}',
      '#cook .ck-recipe{margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:5px 6px;border-radius:16px;background:#fffdf6;box-shadow:0 2px 6px #0004}',
      '#cook .ck-recipe>p{margin:0 0 3px;font-size:13px;color:#8a5a3a;display:flex;align-items:center;gap:6px}',
      '#cook .ck-recipe>p>span{flex:1;min-width:0}',
      '#cook .ck-hint{flex:none;border:none;border-radius:999px;background:#5aa5d8;color:#fff;font:inherit;font-size:13px;padding:4px 10px;box-shadow:0 2px 0 #2f6f99}',
      '#cook .ck-steps{display:grid;gap:3px}',
      '#cook .ck-ck{position:relative;border:2px solid #e3d3bb;border-radius:10px;background:#fff;font-size:11px;line-height:1.15;padding:3px 1px;color:#4a2d1c;display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0}',
      '#cook .ck-ck i{font-style:normal;font-size:17px}',
      '#cook .ck-ck u{text-decoration:none;width:18px;height:18px;border:2px solid #b98d5e;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:14px;color:#2e7d32}',
      '#cook .ck-ck.now{border-color:#ffb000;background:#fff6d6}',
      '#cook .ck-ck.done{background:#e5f6d8;border-color:#7bb35a}#cook .ck-ck.done u{border-color:#5aa53a;background:#fff}',
      '#cook .ck-pop{position:absolute;inset:0;z-index:20;display:grid;place-items:center;background:#0006;animation:ckFade .25s ease-out}',
      '#cook .ck-pop-card{width:min(80%,330px);display:grid;justify-items:center;gap:8px;padding:14px 14px 16px;border-radius:20px;background:#fffaf0;box-shadow:0 10px 30px #0007;animation:ckCard .4s cubic-bezier(.2,1.4,.4,1)}',
      '#cook .ck-pop-card img{width:80%;max-height:42vh;object-fit:contain}',
      '#cook .ck-pop-card b{font-size:1.15rem;color:#6a3a1a;text-align:center}',
      '#cook .ck-pop-card small{color:#8a5a3a;text-align:center}',
      '#cook .ck-pop-card .btn{width:100%}',
      '.ck-float{position:fixed;z-index:61;pointer-events:none;width:70px;height:70px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}',
      '.ck-float img{width:100%;height:100%;object-fit:contain}',
      '#cook-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#cook-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#cook-menu h2{margin:0 0 4px}#cook-menu p{margin:0 0 12px;font-size:14px}#cook-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}',
      '@keyframes ckPop{0%{transform:translate(-50%,-50%) scale(.3)}70%{transform:translate(-50%,-50%) scale(1.12)}100%{transform:translate(-50%,-50%) scale(1)}}',
      '@keyframes ckHop{0%{transform:translate(-50%,-50%)}40%{transform:translate(-50%,-62%) rotate(-6deg)}100%{transform:translate(-50%,-50%)}}',
      '@keyframes ckWant{from{box-shadow:0 0 0 2px #ffd23f88}to{box-shadow:0 0 0 5px #ffd23f,0 0 16px 6px #ffe46baa}}',
      '@keyframes ckGlow{from{opacity:.6}to{opacity:1}}',
      '@keyframes ckBlink{from{opacity:.45}to{opacity:1}}',
      '@keyframes ckSteam{0%{transform:translate(-50%,0) scale(.5);opacity:0}30%{opacity:.85}100%{transform:translate(-50%,-240%) scale(1.5);opacity:0}}',
      '@keyframes ckTipIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
      '@keyframes ckFade{from{opacity:0}to{opacity:1}}',
      '@keyframes ckCard{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}',
      '@media (prefers-reduced-motion:reduce){#cook .ck-t.cut::before,#cook .ck-t.want,#cook .ck-glow,#cook .ck-smoke,#cook .ck-oven{animation:none}}'
    ].join('\n');
    function style() { if (document.getElementById('cook-css')) return; var s = document.createElement('style'); s.id = 'cook-css'; s.textContent = CSS; document.head.appendChild(s); }

    /**
     * 主程式：回傳 Promise<{done:true}>；中途按「離開」回傳 {done:false}（材料已經扣了，下次從頭再做這道菜）
     * opt.dish：bbq／cake／tako；opt.n：要做幾份；opt.exit：右上角有「離開」；opt.title
     */
    function play(child, opt) {
      opt = opt || {};
      style();
      var D = DISH[opt.dish] || DISH.bbq, dishId = DISH[opt.dish] ? opt.dish : 'bbq', n = Math.max(1, opt.n | 0 || 1), name = child && child.name ? child.name : '小朋友';
      var el = document.createElement('div');
      el.id = 'cook'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '做' + D.name); el.setAttribute('data-dish', dishId);
      el.innerHTML = '<div class="ck-top"><h2>' + h(opt.title || D.icon + ' 做' + D.name) + '</h2><span class="ck-step" data-a="step"></span>' +
        (opt.exit ? '<button type="button" class="btn ck-exit" data-a="exit">離開</button>' : '') + '</div>' +
        '<div class="ck-stage" data-a="stage"></div>' +
        '<div class="ck-bench" data-a="bench"><div class="ck-tray" data-a="tray" aria-label="檯面"></div><p class="ck-tip" data-a="tip" aria-live="polite"></p></div>' +
        '<div class="ck-recipe" aria-label="食譜"><p><span>📖 ' + h(D.name) + '的食譜（做完會自動打勾）</span><button type="button" class="ck-hint" data-a="hint">💡 提示</button></p><div class="ck-steps" data-a="recipe" style="grid-template-columns:repeat(' + D.steps.length + ',1fr)"></div></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), trayEl = $('[data-a=tray]'), recipe = $('[data-a=recipe]');
      var cur = 0, timers = [], closed = false, popT = null, hintText = '';
      /** 畫面狀態：obj＝場景上的東西、tg＝可以點的位置、tray＝托盤上的道具、picked＝拿著的道具 */
      var obj = {}, tg = {}, tray = [], picked = null, onAct = null, onStir = null, bar = null, extra = '';
      function setU() { el.style.setProperty('--u', (stage.clientWidth / 100) + 'px'); }
      setU(); window.addEventListener('resize', setU);
      function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
      function sleep(ms) { return new Promise(function (r) { later(r, ms * fast()); }); }
      function tip(t, warn) {
        var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn);
        p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
        clearTimeout(popT); popT = later(function () { p.classList.remove('pop'); }, warn ? 3000 : 2500);
      }
      function hint(t) { hintText = t; tip(t); }
      $('[data-a=hint]').addEventListener('click', function () { tip(hintText || '照食譜一步一步做！'); });

      // ---------- 食譜 ----------
      function drawRecipe() {
        recipe.innerHTML = D.steps.map(function (r, i) {
          var c = i < cur ? ' done' : i === cur ? ' now' : '';
          return '<div class="ck-ck' + c + '" data-ck="' + i + '" aria-label="第 ' + (i + 1) + ' 步 ' + r.name + (i < cur ? '（完成）' : '') + '"><i>' + r.icon + '</i>' + (r.short || r.name) + '<u>' + (i < cur ? '✔' : '') + '</u></div>';
        }).join('');
        $('[data-a=step]').textContent = cur < D.steps.length ? '第 ' + (cur + 1) + '／' + D.steps.length + ' 步' : '完成！';
        el.setAttribute('data-step', cur);
      }
      function stepDone() { cur++; picked = null; tray = []; tg = {}; onAct = onStir = null; bar = null; drawRecipe(); draw(); tip('✔ 打勾了！（' + cur + '／' + D.steps.length + '）'); return sleep(700); }

      // ---------- 畫面 ----------
      function scene(nm) { stage.style.backgroundImage = 'url(' + K + 'zoom_' + nm + '.webp)'; stage.setAttribute('data-scene', nm); }
      function at(p) { return 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%'; }
      function draw() {
        if (closed) return;
        var o = '';
        Object.keys(obj).forEach(function (k) {
          var b = obj[k]; if (!b) return;
          o += '<div class="ck-o' + (b.cls ? ' ' + b.cls : '') + '" data-o="' + k + '" style="' + at(b.p) + (b.z ? ';z-index:' + b.z : '') + '">' +
            (b.segs ? segImg(b) : '<img src="' + h(b.src) + '" alt="" draggable="false">') + (b.over ? '<img class="ck-over" src="' + h(b.over) + '" alt="" style="opacity:' + (b.mix || 0).toFixed(2) + '" draggable="false">' : '') +
            (b.inner || '') + (b.badge ? '<span class="ck-n">' + h(b.badge) + '</span>' : '') + '</div>';
          b.cls = (b.cls || '').replace(/\b(new|hop)\b/g, '').trim();
        });
        o += extra;
        if (bar) o += '<div class="ck-bar' + (bar.mix ? ' mix' : '') + '" data-a="bar" data-p="' + bar.v.toFixed(2) + '"><i style="width:' + Math.min(100, bar.v * 100).toFixed(1) + '%"></i><span>' + h(bar.label) + '</span></div>';
        Object.keys(tg).forEach(function (k) {
          var t = tg[k]; if (!t) return;
          o += '<button type="button" class="ck-t' + (t.round ? ' round' : '') + (t.cut ? ' cut' : '') + (t.want ? ' want' : picked ? ' can' : '') + '" data-t="' + k + '"' + (t.stir ? ' data-stir="1"' : '') + (t.cut ? ' data-cut="1"' : '') + ' style="left:' + t.p[0] + '%;top:' + t.p[1] + '%;width:' + t.p[2] + '%;height:' + t.p[3] + '%" aria-label="' + h(t.label) + '"></button>';
        });
        stage.innerHTML = o;
        trayEl.innerHTML = tray.map(function (id) {
          var it = ITEM[id];
          return '<button type="button" class="ck-ti' + (picked === id ? ' pick' : '') + '" data-ti="' + id + '" aria-label="' + h(it.name) + '"><img src="' + h(it.src) + '" alt="" draggable="false">' + h(it.name) + '</button>';
        }).join('');
        $('[data-a=bench]').classList.toggle('has', tray.length > 0);
      }
      /** 切開的食材：b.segs＝已經切的位置（0～1，圖寬的比例），每一段往兩邊分開一點 */
      function segImg(b) {
        var e = [0].concat(b.segs.slice().sort(function (p, q) { return p - q; }), [1]), n = e.length - 1, o = '<img src="' + h(b.src) + '" alt="" draggable="false" style="visibility:hidden">';
        for (var i = 0; i < n; i++) o += '<img class="ck-seg" src="' + h(b.src) + '" alt="" draggable="false" style="clip-path:polygon(' + (e[i] * 100).toFixed(1) + '% 0,' + (e[i + 1] * 100).toFixed(1) + '% 0,' + (e[i + 1] * 100).toFixed(1) + '% 100%,' + (e[i] * 100).toFixed(1) + '% 100%);transform:translateX(' + ((i - (n - 1) / 2) * 5).toFixed(1) + '%)">';
        return o;
      }
      /** 等孩子做完一件事：fn(道具, 位置, 怎麼做) 回傳 true＝這件事做完、字串＝提示、其他＝繼續；怎麼做：'swipe'＝拿刀沿虛線劃過去、'brush'＝拿刷子刷過去 */
      function until(fn) {
        return new Promise(function (res) {
          onAct = function (it, t, how) {
            var r = fn(it, t, how);
            if (r === true) { onAct = null; draw(); res(); return; }
            if (typeof r === 'string') tip(r, true);
            draw();
          };
          draw();
        });
      }
      function act(it, t, how) { if (onAct && !closed) onAct(it, t, how); }
      /** 進度條（等待）：sec 秒；onTick(v) 每一格呼叫 */
      function wait(sec, label, onTick, mix) {
        return new Promise(function (res) {
          var t0 = Date.now(), ms = sec * 1000 * fast();
          bar = { v: 0, label: label, mix: mix };
          (function tick() {
            if (closed) return;
            var v = ms ? Math.min(1, (Date.now() - t0) / ms) : 1; bar.v = v;
            if (onTick) onTick(v);
            draw();
            if (v >= 1) { res(); return; }
            later(tick, 200);
          })();
        });
      }

      // ---------- 點、拖曳 ----------
      trayEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ti]'); if (!b || dragMoved) return;
        var id = b.getAttribute('data-ti');
        picked = picked === id ? null : id;
        if (picked) tip('拿起' + ITEM[id].name + '了！點要放的地方。');
        draw();
      });
      stage.addEventListener('click', function (e) {
        var b = e.target.closest('[data-t]'); if (!b) return;
        if (picked === 'brush') return;   // 刷子在 pointerdown 就刷了
        act(picked, b.getAttribute('data-t'));
      });
      var drag = null, dragMoved = false;
      trayEl.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('[data-ti]'); if (!b) return;
        drag = { id: b.getAttribute('data-ti'), x: e.clientX, y: e.clientY, f: null }; dragMoved = false;
      });
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      function onMove(e) {
        if (cutRun) {   // 拿刀沿虛線往下（或往上）劃過虛線長度的一半，就算切一刀
          if (Math.abs(e.clientY - cutRun.y) > cutRun.h * 0.5) { var ct = cutRun.t; cutRun = null; act(picked, ct, 'swipe'); }
          return;
        }
        if (brushing) {   // 拿著刷子，手指滑過哪個洞就刷哪個洞
          var u = document.elementFromPoint(e.clientX, e.clientY), hb = u && u.closest && u.closest('#cook [data-t]');
          if (hb && hb.getAttribute('data-t') !== brushing.last) { brushing.last = hb.getAttribute('data-t'); act(picked, brushing.last, 'brush'); }
          return;
        }
        if (stir && onStir) {
          var r = stage.getBoundingClientRect(), dx = e.clientX - stir.x, dy = e.clientY - stir.y;
          stir.x = e.clientX; stir.y = e.clientY;
          onStir(Math.sqrt(dx * dx + dy * dy) / r.width);
          return;
        }
        if (!drag) return;
        if (!drag.f && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 12) {
          dragMoved = true; picked = drag.id; draw();
          drag.f = document.createElement('div'); drag.f.className = 'ck-float'; drag.f.innerHTML = '<img src="' + h(ITEM[drag.id].src) + '" alt="">';
          document.body.appendChild(drag.f);
        }
        if (drag.f) { drag.f.style.left = e.clientX + 'px'; drag.f.style.top = e.clientY + 'px'; }
      }
      function onUp(e) {
        stir = null; cutRun = null; brushing = null;
        if (!drag) return;
        var d = drag; drag = null;
        if (d.f) {
          d.f.remove();
          var under = document.elementFromPoint(e.clientX, e.clientY), b = under && under.closest && under.closest('#cook [data-t]');
          if (b) act(d.id, b.getAttribute('data-t'));
          later(function () { dragMoved = false; }, 50);
        }
      }
      // 攪拌：拿著打蛋器在碗上畫圈（手指在碗上移動的距離）
      var stir = null, cutRun = null, brushing = null;
      stage.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('[data-t]');
        var tt = b && tg[b.getAttribute('data-t')];
        if (tt && tt.cut && picked && /^knife/.test(picked)) { cutRun = { t: b.getAttribute('data-t'), y: e.clientY, h: b.getBoundingClientRect().height }; return; }
        if (picked === 'brush' && onAct) { brushing = { last: tt ? b.getAttribute('data-t') : null }; if (tt) act('brush', brushing.last, 'brush'); return; }
        if (onStir && b && tg[b.getAttribute('data-t')] && tg[b.getAttribute('data-t')].stir) {
          if (picked !== 'whisk') { tip('先拿打蛋器！', true); return; }
          stir = { x: e.clientX, y: e.clientY };
        }
      });

      // ---------- 結束 ----------
      var finish;
      var done = new Promise(function (r) { finish = r; });
      function close(res) {
        if (closed) return; closed = true;
        timers.forEach(clearTimeout); window.removeEventListener('resize', setU);
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
        el.remove(); finish(res);
      }
      if (opt.exit) $('[data-a=exit]').addEventListener('click', function () { close({ done: false }); });   // 材料已經扣了；下次從頭再做這道菜
      function popDish(extraLine) {
        return new Promise(function (r) {
          var p = document.createElement('div'); p.className = 'ck-pop';
          p.innerHTML = '<div class="ck-pop-card" data-testid="cook-done"><img src="' + h(D.dish) + '" alt=""><b>' + h(D.icon + ' ' + D.name + ' ' + n + ' ' + D.unit + '做好了！') + '</b>' +
            (extraLine ? '<small>' + h(extraLine) + '</small>' : '') + '<button type="button" class="btn primary" data-a="ok">放到出餐台！</button></div>';
          el.appendChild(p);
          p.querySelector('[data-a=ok]').addEventListener('click', function () { r(); });
        });
      }

      // ================= 🔥 火燒石板烤肉 =================
      async function bbq() {
        scene('prep');
        // 2026-12-22 家長：切好的材料放在架子上（串竹籤時點這裡）；左邊紅色生肉砧板、右邊綠色蔬菜砧板
        var PILE = { chicken: [30, 29, 17], mushroom: [50, 29, 15], broccoli: [70, 29, 16] }, CUT = { chicken: 'chicken_cubes', mushroom: 'mushroom_slices', broccoli: 'broccoli_florets' };
        var EMO = { chicken: '🍗', mushroom: '🍄', broccoli: '🥦' };
        var BD = { m: [27, 62, 40], v: [73, 62, 40] }, ON = { m: [27, 60, 27], v: [73, 60, 23] };
        var LINES = { chicken: [0.3, 0.5, 0.7], mushroom: [0.38, 0.62], broccoli: [0.38, 0.62] }, RAT = { chicken: 377 / 512, mushroom: 1, broccoli: 1 };
        obj.boardM = { src: C + 'board_meat.webp', p: BD.m }; obj.boardV = { src: C + 'board_veg.webp', p: BD.v };
        obj.box = { src: M + 'item_chicken.webp', p: [27, 29, 22] };
        await talkSeq([L(XL('cook'), name + '，今天要做火燒石板烤肉！先把雞肉、花椰菜、蘑菇切好。'),
          L(XL('talk'), '生肉和蔬菜要分開切：紅色的肉刀切生肉，放紅色砧板；綠色的菜刀切蔬菜，放綠色砧板！')]);
        // ① 切材料：點盒子打開雞肉 → 移到生肉砧板並去骨；蔬菜放蔬菜砧板；拿對的刀沿虛線往下劃
        var left = ['chicken', 'broccoli', 'mushroom'], on = { m: null, v: null }, cuts = { m: [], v: [] };
        tray = ['knifeM', 'knifeV', 'broccoli', 'mushroom'];
        tg.box = { p: [27, 29, 20, 14], label: '盒裝雞肉', want: true }; tg.boardM = { p: [27, 62, 36, 22], label: '紅色的生肉砧板' }; tg.boardV = { p: [73, 62, 36, 22], label: '綠色的蔬菜砧板' };
        function lines(sd) {
          Object.keys(tg).forEach(function (k) { if (k.indexOf(sd + 'c') === 0) delete tg[k]; });
          var bk = sd === 'm' ? 'boardM' : 'boardV', id = on[sd];
          if (id) delete tg[bk]; else tg[bk] = { p: [BD[sd][0], 62, 36, 22], label: sd === 'm' ? '紅色的生肉砧板' : '綠色的蔬菜砧板' };   // 砧板上有東西時只留虛線，不顯示砧板的框
          if (!id) return;
          var p = ON[sd], hh = p[2] * RAT[id] * 0.8;
          LINES[id].forEach(function (x, i) { if (cuts[sd].indexOf(x) < 0) tg[sd + 'c' + i] = { p: [p[0] + (x - 0.5) * p[2], p[1], 7, hh * 1.15], label: ITEM[id].name + '的第 ' + (i + 1) + ' 刀虛線', cut: true }; });
        }
        hint('點盒裝雞肉打開；蔬菜放到綠色砧板。拿對的刀，沿白色虛線往下劃！');
        await until(function (it, t, how) {
          if (t === 'box') {
            if (!obj.box) return;
            obj.box = { src: C + 'chicken_tray_open.webp', p: [27, 29, 22], cls: 'hop' }; delete tg.box; picked = null; draw();
            talkSeq([L(XL('talk'), '把雞腿移到紅色的生肉砧板上，骨頭先去掉，只留雞肉！')]).then(function () {
              obj.box = null; on.m = 'chicken'; cuts.m = []; obj.onM = { src: C + 'chicken_raw.webp', p: ON.m, cls: 'new', segs: [] }; lines('m');
              hint('拿紅色的肉刀，沿雞肉上的白色虛線往下劃，切 3 刀！'); draw();
            });
            return;
          }
          var sd = /^([mv])c(\d)$/.exec(t || '');
          if (sd) {
            var b = sd[1], id = on[b], x = LINES[id][+sd[2]];
            var need = b === 'm' ? 'knifeM' : 'knifeV';
            if (!it || !/^knife/.test(it)) return '先從下面拿刀子！';
            if (it !== need) return b === 'm' ? '生肉要用紅色的肉刀喔！' : '蔬菜要用綠色的菜刀喔！';
            if (how !== 'swipe') return '拿著刀，沿白色虛線往下劃一刀！';
            cuts[b].push(x); var o = obj[b === 'm' ? 'onM' : 'onV']; o.segs = cuts[b].slice(); o.cls = 'hop'; lines(b);
            var nn = cuts[b].length, all = LINES[id].length;
            if (nn < all) { tip('切！（' + nn + '／' + all + '）'); return; }
            obj[b === 'm' ? 'onM' : 'onV'] = null; obj[id] = { src: C + CUT[id] + '.webp', p: PILE[id], cls: 'new' }; on[b] = null; lines(b);
            left = left.filter(function (q) { return q !== id; });
            if (!left.length) return true;
            tip(ITEM[id].name + '切好了！'); hint(obj.box ? '點盒裝雞肉打開！' : on.m || on.v ? '把另一樣也切完！' : '再把下一樣材料放到綠色砧板上！');
            return;
          }
          if (t !== 'boardM' && t !== 'boardV') return;
          if (!it) return '先從下面拿東西喔！';
          if (/^knife/.test(it)) return (t === 'boardM' ? (on.m ? '' : obj.box ? '先點盒裝雞肉打開！' : '') : (on.v ? '' : '先把蔬菜放到綠色砧板上！')) || '沿食材上的白色虛線往下劃！';
          if (t === 'boardM') return '蔬菜要放綠色的蔬菜砧板喔！';
          if (on.v) return '砧板上還有' + ITEM[on.v].name + '，先切完它！';
          on.v = it; cuts.v = []; obj.onV = { src: ITEM[it].src, p: ON.v, cls: 'new', segs: [] }; tray = tray.filter(function (q) { return q !== it; }); picked = null; lines('v');
          hint('拿綠色的菜刀，沿' + ITEM[it].name + '上的白色虛線往下劃，切 2 刀！');
        });
        obj.boardM = obj.boardV = null;
        await stepDone();
        // ② 串竹籤（照順序：雞肉、蘑菇、花椰菜、雞肉、蘑菇、雞肉）
        var ORDER = ['chicken', 'mushroom', 'broccoli', 'chicken', 'mushroom', 'chicken'], k = 0;
        obj.skewer = { src: C + 'skewer_empty.webp', p: [50, 62, 50], cls: 'new', over: C + 'skewer_raw.webp', mix: 0 };
        ['chicken', 'mushroom', 'broccoli'].forEach(function (id) { tg[id] = { p: [PILE[id][0], PILE[id][1], PILE[id][2], 10], label: ITEM[id].name }; });
        function seq() { extra = '<div class="ck-seq" data-a="seq">' + ORDER.map(function (id, i) { return '<b class="' + (i < k ? 'on' : i === k ? 'next' : '') + '">' + (i < k ? EMO[id] : i === k ? '❔' : '') + '</b>'; }).join('') + '</div>'; }
        seq();
        await talkSeq([L(XL('talk'), '串竹籤要照順序：雞肉、蘑菇、花椰菜、雞肉、蘑菇、雞肉！點材料，就會串上去。')]);
        hint('照順序點材料：' + ORDER.map(function (id) { return ITEM[id].name; }).join('、'));
        await until(function (it, t) {
          if (!PILE[t]) return;
          if (t !== ORDER[k]) return '照順序喔！下一個是' + ITEM[ORDER[k]].name + '。';
          k++; obj.skewer.mix = k / ORDER.length; obj.skewer.cls = 'hop'; seq();
          return k >= ORDER.length ? true : null;
        });
        extra = ''; obj.skewer.src = C + 'skewer_raw.webp'; obj.skewer.over = null;
        if (n > 1) { obj.skewer.badge = '×' + n; await talkSeq([L(XL('smile'), '串得真漂亮！另外 ' + (n - 1) + ' 串，我照你的順序串好了！')]); }
        await stepDone();
        // ③ 撒香料
        var shakes = 0, flakes = '';
        tray = ['spice']; tg.skewer = { p: [50, 62, 44, 20], label: '烤串' };
        hint('拿火山香料，在烤串上撒 3 下！');
        await until(function (it, t) {
          if (t !== 'skewer') return;
          if (it !== 'spice') return '要拿火山香料喔！';
          shakes++; obj.skewer.cls = 'hop';
          for (var j = 0; j < 6; j++) flakes += '<i class="ck-flake" style="left:' + (20 + Math.random() * 60).toFixed(1) + '%;top:' + (25 + Math.random() * 45).toFixed(1) + '%;--r:' + (Math.random() * 90 | 0) + 'deg"></i>';
          obj.skewer.inner = flakes; tip('沙沙沙～（' + shakes + '／3）');
          return shakes >= 3 ? true : null;
        });
        await stepDone();
        // ④ 燒熱岩板
        scene('stove');
        var slabP = [50, 55, 44];
        obj = { slab: { src: T + 'slab_flat.webp', p: slabP, cls: 'new' }, wait: { src: C + 'skewer_raw.webp', p: [85, 60, 26], inner: flakes, badge: n > 1 ? '×' + n : '' } };
        tg.knob = { p: [37, 68, 8, 6], label: '爐子的旋鈕', want: true, round: true };
        hint('轉開爐子的旋鈕，把火山岩板燒熱！');
        await until(function (it, t) { return t === 'knob' ? true : null; });
        tg = {};
        await wait(3, '🔥 岩板燒熱中…', function (v) { extra = '<i class="ck-glow" style="left:50%;top:55%;width:' + (20 + v * 30).toFixed(0) + '%;height:' + (6 + v * 10).toFixed(0) + '%"></i>'; });
        await stepDone();
        extra = '<i class="ck-glow" style="left:50%;top:55%;width:50%;height:16%"></i>';
        // ⑤ 烤兩面：夾到岩板上 → 變色了翻面 → 再變色夾起來
        tray = ['tongs']; tg.wait = { p: [85, 60, 24, 16], label: '等著烤的烤串', want: true };
        hint('用夾子把烤串夾到燒熱的岩板上！');
        await until(function (it, t) {
          if (t !== 'wait') return;
          if (it !== 'tongs') return '很燙！要用夾子夾喔！';
          return true;
        });
        obj.wait = null; obj.skewer = { src: C + 'skewer_raw.webp', p: [50, 52, 40], cls: 'new', inner: flakes, over: C + 'skewer_cooked.webp', mix: 0, badge: n > 1 ? '×' + n : '' };
        tg = {}; draw();
        for (var side = 0; side < 2; side++) {
          await wait(4, side ? '🔥 烤另一面…' : '🔥 滋滋滋…烤第一面', function (v) { obj.skewer.mix = side * 0.5 + v * 0.5; });
          bar = null; tg.skewer = { p: [50, 52, 38, 18], label: '岩板上的烤串', want: true };
          hint(side ? '另一面也金黃了！用夾子夾起來！' : '變色了！用夾子翻面！');
          var smoke = later(function () { extra += '<i class="ck-smoke" style="left:50%;top:44%"></i>'; tip('冒煙了！快用夾子' + (side ? '夾起來' : '翻面') + '！', true); draw(); }, 6000 * fast() + 4000);
          await until(function (it, t) {
            if (t !== 'skewer') return;
            if (it !== 'tongs') return '很燙！要用夾子喔！';
            return true;
          });
          clearTimeout(smoke); extra = '<i class="ck-glow" style="left:50%;top:55%;width:50%;height:16%"></i>'; obj.skewer.cls = 'hop'; tg = {};
          if (!side) tip('翻面了！');
        }
        await stepDone();
        // ⑥ 裝盤：夾到盤子上，關火
        tray = ['tongs']; 
        obj.plate = null; tg.skewer = { p: [50, 52, 38, 18], label: '岩板上的烤串', want: true };
        hint('用夾子把烤好的烤串夾到盤子上！');
        await until(function (it, t) { if (t !== 'skewer') return; if (it !== 'tongs') return '很燙！要用夾子喔！'; return true; });
        extra = ''; obj.skewer = null; obj.slab = null; obj.plate = { src: D.dish, p: [50, 54, 56], cls: 'new' };
        tip('關火了！');
        await stepDone();
        await popDish(n > 1 ? '小莉照你的做法，一共烤了 ' + n + ' 串。' : '');
      }

      // ================= 🌰 森林榛果蛋糕 =================
      async function cake() {
        scene('prep');
        var BOWL = [36, 58, 36];
        obj.bowl = { src: C + 'mixing_bowl.webp', p: BOWL };
        await talkSeq([L(XL('cook'), name + '，今天要烤森林榛果蛋糕！一個蛋糕切 4 片。'), L(XL('talk'), '先在碗裡打 2 顆蛋！')]);
        // ① 打蛋
        var eggs = 0;
        tray = ['egg']; tg.bowl = { p: [BOWL[0], BOWL[1], 32, 20], label: '攪拌碗' };
        hint('拿雞蛋，打進碗裡（要 2 顆）！');
        await until(function (it, t) {
          if (t !== 'bowl') return;
          if (it !== 'egg') return '先打蛋喔！';
          eggs++; obj.bowl.cls = 'hop';
          obj.shell = { src: C + 'egg_shells.webp', p: [80, 62, 20], cls: eggs === 1 ? 'new' : '' };
          if (eggs < 2) { tip('啪！再一顆！'); return; }
          obj.bowl.src = C + 'bowl_eggs.webp'; return true;
        });
        await stepDone();
        // ② 加牛奶、麵粉
        var add = {};
        tray = ['milk', 'flour']; tg.bowl = { p: [BOWL[0], BOWL[1], 32, 20], label: '攪拌碗' };
        hint('把牛奶和麵粉都倒進碗裡！');
        await until(function (it, t) {
          if (t !== 'bowl') return;
          if (it !== 'milk' && it !== 'flour') return '要加牛奶和麵粉喔！';
          if (add[it]) return ITEM[it].name + '已經加過了！';
          add[it] = 1; obj.bowl.cls = 'hop'; tray = tray.filter(function (x) { return x !== it; }); picked = null;
          if (!(add.milk && add.flour)) { tip('倒進去了！還要加' + (add.milk ? '麵粉' : '牛奶') + '。'); return; }
          return true;
        });
        // 加完還沒攪拌：有一顆一顆的麵粉結塊
        var LUMP = [[30, 34], [52, 30], [66, 40], [40, 46], [58, 50], [46, 38]];
        function lumps(a) { return LUMP.map(function (q) { return '<i class="ck-lump" style="left:' + q[0] + '%;top:' + q[1] + '%;opacity:' + a.toFixed(2) + '"></i>'; }).join(''); }
        obj.bowl.src = C + 'bowl_batter.webp'; obj.bowl.inner = lumps(1);
        await stepDone();
        // ③ 攪拌（拿打蛋器在碗上畫圈）
        var mix = 0;
        tray = ['whisk']; tg.bowl = { p: [BOWL[0], BOWL[1], 34, 22], label: '攪拌碗', stir: true, want: true };
        bar = { v: 0, label: '🌀 攪拌到滑順', mix: true };
        hint('拿打蛋器，在碗上一直畫圈圈，攪到沒有結塊！');
        await new Promise(function (res) {
          onStir = function (d) {
            var was = mix; mix = Math.min(1, mix + d / (5 * (window.__cgpCookFast ? 0.1 : 1)));
            bar.v = mix; obj.bowl.inner = lumps(1 - mix);
            if (mix >= 1) { onStir = null; res(); }
            if (mix >= 1 || Math.floor(mix * 40) !== Math.floor(was * 40)) draw();
          };
          onAct = function (it, t) { if (t === 'bowl' && it !== 'whisk') tip('先拿打蛋器！', true); };
          draw();
        });
        onAct = null; obj.bowl.inner = ''; tip('滑順了！');
        await stepDone();
        // ④ 倒進烤模
        obj.pan = { src: C + 'cake_pan.webp', p: [76, 60, 30], cls: 'new' };
        tray = ['bowl']; obj.bowl = null; tg.pan = { p: [76, 60, 28, 18], label: '烤模' };
        hint('把麵糊碗拿起來，倒進烤模！');
        await until(function (it, t) { if (t !== 'pan') return; if (it !== 'bowl') return '要拿麵糊碗來倒喔！'; return true; });
        obj.pan.src = C + 'cake_pan_batter.webp'; obj.pan.cls = 'hop';
        obj.bowl = { src: C + 'mixing_bowl.webp', p: [30, 60, 26] };
        await stepDone();
        // ⑤ 烤蛋糕：放進烤箱 → 轉旋鈕 → 看時鐘等它烤好 → 戴隔熱手套拿出來
        scene('stove'); obj = {};
        tray = ['pan']; tg.oven = { p: [50, 81, 30, 12], label: '烤箱' };
        hint('把烤模放進烤箱！');
        await until(function (it, t) { if (t !== 'oven') return; if (it !== 'pan') return '要把烤模放進去喔！'; return true; });
        tray = []; tg = { knob: { p: [56, 68, 8, 6], label: '烤箱的旋鈕', want: true, round: true }, oven: { p: [50, 81, 30, 12], label: '烤箱' } };
        hint('轉開烤箱的旋鈕！');
        await until(function (it, t) { if (t === 'oven') return '先轉開旋鈕，烤箱才會熱！'; return t === 'knob' ? true : null; });
        tg = { oven: { p: [50, 81, 30, 12], label: '烤箱' } }; extra = '<i class="ck-oven"></i>';
        var baked = false;
        onAct = function (it, t) { if (t === 'oven' && !baked) tip('還沒烤好！看上面的時鐘，等它走完。', true); };
        await wait(8, '⏰ 烤蛋糕中…', function (v) { bar.label = '⏰ 烤蛋糕中…還要 ' + Math.max(0, Math.ceil(8 * (1 - v))) + ' 分鐘'; });
        baked = true; bar = null; tray = ['mitt']; tg.oven.want = true; tip('叮！蛋糕烤好了！');
        hint('烤箱很燙！戴上隔熱手套，再把蛋糕拿出來。');
        await until(function (it, t) { if (t !== 'oven') return; if (it !== 'mitt') return '很燙！先戴隔熱手套！'; return true; });
        extra = ''; obj.pan = { src: C + 'cake_pan_baked.webp', p: [84, 58, 28], cls: 'new' };
        await stepDone();
        // ⑥ 放涼、倒到盤子上
        scene('prep'); obj = { pan: { src: C + 'cake_pan_baked.webp', p: [72, 58, 30] } };
        await wait(3, '🌬️ 放涼一下…');
        bar = null; tg.pan = { p: [72, 58, 28, 18], label: '烤好的蛋糕', want: true };
        hint('涼了！點烤模，把蛋糕倒到盤子上。');
        await until(function (it, t) { return t === 'pan' ? true : null; });
        obj.pan = { src: C + 'cake_pan.webp', p: [82, 62, 20] };
        obj.cake = { src: C + 'cake_plain.webp', p: [40, 57, 46], cls: 'new' };
        await stepDone();
        // ⑦ 裝飾：先擠 5 球鮮奶油，再在每一球放榛果
        var SPOT = [[28, 27], [40, 21], [52, 19], [64, 21], [74, 27]], cream = {}, nut = {};   // cake_plain（512×397）蛋糕頂面上的 5 個點（%）
        function deco() {
          obj.cake.inner = SPOT.map(function (q, i) { return cream[i] ? '<i class="ck-cream" style="left:' + q[0] + '%;top:' + q[1] + '%">' + (nut[i] ? '<img src="' + T + 'hazelnuts.webp" alt="">' : '') + '</i>' : ''; }).join('');
        }
        tray = ['cream', 'nut'];
        SPOT.forEach(function (q, i) { tg['s' + i] = { p: [40 + (q[0] - 50) * 0.46, 57 + (q[1] - 50) * 0.46 * 397 / 512 * 0.8, 8, 7], label: '蛋糕上第 ' + (i + 1) + ' 個位置', round: true }; });
        hint('拿擠花袋在蛋糕上擠 5 球鮮奶油，再在每一球放上榛果！');
        await until(function (it, t) {
          if (!/^s\d$/.test(t)) return;
          var i = +t.slice(1);
          if (!it) return '先拿擠花袋或榛果！';
          if (it === 'cream') { if (cream[i]) return '這裡擠過了，換旁邊！'; cream[i] = 1; }
          else if (it === 'nut') { if (!cream[i]) return '先擠鮮奶油，榛果才黏得住！'; if (nut[i]) return '這裡放過榛果了！'; nut[i] = 1; }
          else return '要用擠花袋和榛果裝飾！';
          deco();
          var c = Object.keys(cream).length, m = Object.keys(nut).length;
          tip('鮮奶油 ' + c + '／5、榛果 ' + m + '／5');
          return m >= 5 ? true : null;
        });
        obj.cake.src = D.dish; obj.cake.inner = ''; obj.cake.cls = 'new';
        await stepDone();
        var cakes = Math.ceil(n / 4);
        await popDish('一個蛋糕切 4 片' + (cakes > 1 ? '，小莉照你的做法再烤了 ' + (cakes - 1) + ' 個' : '') + '，一共 ' + n + ' 片。');
      }

      // ================= 🐙 深海章魚燒 =================
      async function tako() {
        scene('prep');
        // 2026-12-22 家長：所有料理的切法都比照蔬菜湯（拿刀沿白色虛線往下劃）；章魚是生的海鮮，用紅色肉刀＋生肉砧板
        var OP = [42, 60, 34], OX = [0.22, 0.4, 0.58, 0.76], ocut = [];
        obj.board = { src: C + 'board_meat.webp', p: [42, 62, 48] };
        obj.octo = { src: C + 'octo_tentacle.webp', p: OP, segs: [] };
        await talkSeq([L(XL('cook'), name + '，今天要做深海章魚燒！一份 6 顆。'), L(XL('talk'), '章魚是生的海鮮，跟生肉一樣，要用紅色的肉刀、在紅色砧板上切！')]);
        // ① 切章魚：拿肉刀沿白色虛線往下劃 4 刀
        function olines() { Object.keys(tg).forEach(function (k) { delete tg[k]; }); OX.forEach(function (x, i) { if (ocut.indexOf(x) < 0) tg['oc' + i] = { p: [OP[0] + (x - 0.5) * OP[2], OP[1], 7, OP[2] * 357 / 512 * 0.8 * 1.15], label: '章魚腳的第 ' + (i + 1) + ' 刀虛線', cut: true }; }); }
        tray = ['knifeM', 'knifeV']; olines();
        hint('拿紅色的肉刀，沿章魚腳上的白色虛線往下劃，切 4 刀！');
        await until(function (it, t, how) {
          var m = /^oc(\d)$/.exec(t || ''); if (!m) return;
          if (!it || !/^knife/.test(it)) return '先從下面拿刀子！';
          if (it !== 'knifeM') return '章魚是生的海鮮，要用紅色的肉刀喔！';
          if (how !== 'swipe') return '拿著刀，沿白色虛線往下劃一刀！';
          ocut.push(OX[+m[1]]); obj.octo.segs = ocut.slice(); obj.octo.cls = 'hop'; olines();
          tip('切！（' + ocut.length + '／4）');
          if (ocut.length < 4) return;
          obj.octo = null; obj.bits = { src: C + 'octo_bits.webp', p: [82, 60, 22], cls: 'new' };
          return true;
        });
        await stepDone();
        // ② 調麵糊：蛋、麵粉（小莉加水）→ 攪拌 → 倒進麵糊壺
        var BOWL = [38, 58, 34], add = {};
        obj.bowl = { src: C + 'mixing_bowl.webp', p: BOWL, cls: 'new' };
        tray = ['egg', 'flour']; tg.bowl = { p: [BOWL[0], BOWL[1], 30, 20], label: '攪拌碗' };
        hint('把雞蛋和麵粉加進碗裡！');
        await until(function (it, t) {
          if (t !== 'bowl') return;
          if (it !== 'egg' && it !== 'flour') return '要加雞蛋和麵粉喔！';
          if (add[it]) return ITEM[it].name + '已經加過了！';
          add[it] = 1; obj.bowl.cls = 'hop'; tray = tray.filter(function (x) { return x !== it; }); picked = null;
          if (it === 'egg') obj.bowl.src = C + 'bowl_eggs.webp';
          if (!(add.egg && add.flour)) { tip('加進去了！還要加' + (add.egg ? '麵粉' : '雞蛋') + '。'); return; }
          return true;
        });
        obj.bowl.src = C + 'bowl_batter.webp';
        await talkSeq([L(XL('talk'), '我再加一點水。用打蛋器攪一攪，變成麵糊！')]);
        var mix = 0;
        tray = ['whisk']; tg.bowl = { p: [BOWL[0], BOWL[1], 32, 22], label: '攪拌碗', stir: true, want: true };
        bar = { v: 0, label: '🌀 攪拌麵糊', mix: true };
        hint('拿打蛋器，在碗上畫圈圈攪拌！');
        await new Promise(function (res) {
          onStir = function (d) { mix = Math.min(1, mix + d / (3 * (window.__cgpCookFast ? 0.1 : 1))); bar.v = mix; if (mix >= 1) { onStir = null; res(); } draw(); };
          onAct = function (it, t) { if (t === 'bowl' && it !== 'whisk') tip('先拿打蛋器！', true); };
          draw();
        });
        onAct = null; obj.bowl = { src: C + 'mixing_bowl.webp', p: [30, 60, 26] }; obj.jug = { src: C + 'batter_jug.webp', p: [56, 58, 26], cls: 'new' };
        tip('麵糊倒進麵糊壺了！');
        await stepDone();
        // ③ 燒熱烤盤
        scene('stove');
        var PAN = [50, 55, 60], panH = PAN[2] * 368 / 512 * 0.8;   // 特寫 1080×1350：高度% ＝ 寬度% × 0.8
        obj = { pan: { src: C + 'tk_pan.webp', p: PAN, cls: 'new' }, boat: { src: C + 'tk_boat.webp', p: [87, 62, 24] }, cup: { src: C + 'oil_cup.webp', p: [14, 60, 20] } };
        tg.knob = { p: [37, 68, 8, 6], label: '爐子的旋鈕', want: true, round: true };
        hint('轉開爐子的旋鈕，把烤盤燒熱！');
        await until(function (it, t) { return t === 'knob' ? true : null; });
        tg = {};
        await wait(3, '🔥 烤盤燒熱中…', function (v) { extra = '<i class="ck-glow" style="left:44%;top:56%;width:' + (30 + v * 30).toFixed(0) + '%;height:' + (8 + v * 10).toFixed(0) + '%"></i>'; });
        var glow = extra;
        await stepDone();
        // 9 個洞的位置（特寫上的 %）
        var holes = [];
        HOLE_Y.forEach(function (y) { HOLE_X.forEach(function (x) { holes.push([PAN[0] + (x - 50) * PAN[2] / 100, PAN[1] + (y - 50) * panH / 100]); }); });
        var hd = HOLE_D * PAN[2] / 100, st = holes.map(function () { return 0; });   // 0 空、1 麵糊、2 生（有章魚）、3 翻一半、4 熟
        function balls() {
          extra = glow + holes.map(function (q, i) {
            var s = st[i];
            if (!s) return '';
            if (s === 1) return '<i class="ck-batter" style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + (hd * 0.9).toFixed(2) + '%;height:' + (hd * 0.9 * 0.8).toFixed(2) + '%"></i>';
            var src = C + (s === 2 ? 'tk_raw' : s === 3 ? 'tk_half' : 'tk_done') + '.webp';
            return '<div class="ck-ball' + (ready[i] ? ' ok' : '') + '" data-ball="' + i + '" data-st="' + s + '" style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + (hd * 1.05).toFixed(2) + '%"><img src="' + src + '" alt=""></div>';
          }).join('');
        }
        var ready = holes.map(function () { return false; });
        function holeTargets(want) { tg = {}; holes.forEach(function (q, i) { tg['h' + i] = { p: [q[0], q[1], hd, hd * 0.8], label: '第 ' + (i + 1) + ' 個洞', round: true, want: want && want(i) }; }); }
        // ④ 刷油（2026-12-22 家長）：刷子先在油碗沾油（一次刷 5 個洞），再刷 9 個洞；手指滑過去或一個一個點都可以
        var oiled = holes.map(function () { return false; }), ink = 0;
        function oilHtml() { return holes.map(function (q, i) { return oiled[i] ? '<i class="ck-oil" data-oil="' + i + '" style="left:' + q[0] + '%;top:' + q[1] + '%;width:' + (hd * 0.95).toFixed(2) + '%;height:' + (hd * 0.95 * 0.8).toFixed(2) + '%"></i>' : ''; }).join(''); }
        tray = ['brush']; holeTargets(); tg.cup = { p: [14, 60, 18, 13], label: '油碗', want: true };
        hint('拿刷子，先在油碗沾油，再把 9 個洞都刷一刷！');
        await until(function (it, t) {
          if (t === 'cup') {
            if (it !== 'brush') return '先拿刷子，再沾油！';
            ink = 5; obj.cup.cls = 'hop'; tg.cup.want = false; tip('沾好油了！在洞上刷一刷！'); return;
          }
          if (!/^h\d$/.test(t)) return;
          if (it !== 'brush') return '要拿刷子刷油喔！';
          var i = +t.slice(1); if (oiled[i]) return;
          if (!ink) { tg.cup.want = true; return '刷子沒有油了，再到油碗沾一下！'; }
          ink--; oiled[i] = true; tg[t].want = false; extra = glow + oilHtml();
          var c = oiled.filter(Boolean).length; tip('刷好 ' + c + '／9');
          if (c >= 9) return true;
          if (!ink) { tg.cup.want = true; hint('刷子沒有油了，再到油碗沾一下！'); }
        });
        glow += oilHtml(); extra = glow; obj.cup = null; tip('烤盤刷好油了，章魚燒才不會黏住！');
        await stepDone();
        // ⑤ 倒麵糊
        tray = ['jug']; holeTargets();
        hint('拿麵糊壺，每個洞都倒麵糊（9 個）！');
        await until(function (it, t) {
          if (!/^h\d$/.test(t)) return;
          if (it !== 'jug') return '要拿麵糊壺來倒喔！';
          var i = +t.slice(1); if (st[i]) return '這個洞倒過了！';
          st[i] = 1; balls();
          var c = st.filter(Boolean).length; tip('倒好 ' + c + '／9');
          return c >= 9 ? true : null;
        });
        await stepDone();
        // ⑥ 放章魚
        tray = ['octo']; holeTargets();
        hint('拿章魚塊，每個洞放 1 塊！');
        await until(function (it, t) {
          if (!/^h\d$/.test(t)) return;
          if (it !== 'octo') return '要放章魚塊喔！';
          var i = +t.slice(1); if (st[i] >= 2) return '這個洞已經有章魚了！';
          st[i] = 2; balls();
          var c = st.filter(function (s) { return s >= 2; }).length; tip('放好 ' + c + '／9');
          return c >= 9 ? true : null;
        });
        await stepDone();
        // ⑦ 翻面：底部變金黃（發光）才能翻；翻兩次變圓球
        tray = ['picks'];
        for (var round = 0; round < 2; round++) {
          ready = holes.map(function () { return false; }); balls(); tg = {};
          await wait(round ? 3 : 4, round ? '🔥 再烤一下…' : '🔥 滋滋滋…等底部變金黃');
          bar = null; ready = holes.map(function () { return true; }); balls();
          holeTargets(function (i) { return st[i] === 2 + round; });
          hint(round ? '再用竹籤翻一次，變成圓圓的球！' : '底部金黃了！用竹籤翻半圈！');
          await until(function (it, t) {
            if (!/^h\d$/.test(t)) return;
            if (it !== 'picks') return '要用竹籤翻喔！';
            var i = +t.slice(1); if (st[i] !== 2 + round) return '這顆翻過了！';
            st[i]++; ready[i] = false; balls(); tg[t].want = false;
            var c = st.filter(function (s) { return s >= 3 + round; }).length; tip('翻好 ' + c + '／9');
            return c >= 9 ? true : null;
          });
        }
        await stepDone();
        // ⑧ 裝盤
        tray = ['picks']; tg.boat = { p: [87, 62, 22, 14], label: '船盤', want: true };
        hint('烤好了！用竹籤把章魚燒夾進船盤！');
        await until(function (it, t) { if (t !== 'boat') return; if (it !== 'picks') return '要用竹籤夾喔！'; return true; });
        st = st.map(function () { return 0; }); balls(); extra = ''; obj.boat = { src: D.dish, p: [80, 58, 34], cls: 'new' };
        await stepDone();
        var pans = Math.ceil(n * 6 / 9);
        await popDish('一份 6 顆' + (pans > 1 ? '，小莉照你的做法再烤了 ' + (pans - 1) + ' 盤' : '') + '，一共 ' + n + ' 份。');
      }

      drawRecipe(); draw();
      var run = dishId === 'cake' ? cake : dishId === 'tako' ? tako : bbq;
      run().then(function () { close({ done: true }); }, function (e) { if (!closed) { close({ done: false }); throw e; } });
      return done;
    }

    function assets() {
      var o = [K + 'zoom_prep.webp', K + 'zoom_stove.webp', NPC + 'xiaoli_cook.webp', NPC + 'xiaoli_talk.webp', NPC + 'xiaoli_smile.webp'];
      Object.keys(ITEM).forEach(function (k) { o.push(ITEM[k].src); });
      ['chicken_cubes', 'mushroom_slices', 'broccoli_florets', 'skewer_empty', 'skewer_raw', 'skewer_cooked', 'mixing_bowl', 'bowl_eggs', 'egg_shells', 'cake_pan', 'cake_pan_baked', 'cake_plain',
        'octo_tentacle', 'oil_cup', 'board_meat', 'board_veg', 'chicken_tray_open', 'chicken_raw', 'tk_pan', 'tk_raw', 'tk_half', 'tk_done', 'tk_boat'].forEach(function (f) { o.push(C + f + '.webp'); });
      o.push(T + 'slab_flat.webp');
      Object.keys(DISH).forEach(function (k) { o.push(DISH[k].dish); });
      return o.filter(function (v, i, a) { return a.indexOf(v) === i; });
    }
    /** 試玩選單（#cook-test）：選一道菜、做 1 份；不寫存檔 */
    function testMenu(child) {
      style();
      return new Promise(function (res) {
        var m = document.createElement('div'); m.id = 'cook-menu'; m.setAttribute('role', 'dialog');
        m.innerHTML = '<div class="card"><h2>🍳 開店做菜試玩</h2><p>我的餐廳開店前的做菜小遊戲（不寫存檔）。</p>' +
          Object.keys(DISH).map(function (k) { return '<button type="button" class="btn" data-dish="' + k + '" data-testid="cook-try-' + k + '">' + DISH[k].icon + ' ' + h(DISH[k].name) + '</button>'; }).join('') +
          '<button type="button" class="btn" data-dish="">返回</button></div>';
        document.body.appendChild(m);
        m.addEventListener('click', function (e) {
          var b = e.target.closest('[data-dish]'); if (!b) return;
          var d = b.getAttribute('data-dish'); m.remove();
          if (!d) { res(); return; }
          play(child, { dish: d, n: 1, exit: true, title: DISH[d].icon + ' ' + DISH[d].name + '（試玩）' }).then(function () { res(); });
        });
      });
    }
    return { play: play, assets: assets, testMenu: testMenu, DISH: DISH };
  };
})();
