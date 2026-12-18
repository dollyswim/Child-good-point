/* 親子集點 — 土島第一章：火星前進基地 V0.1 精簡版（2026-12-06 家長規格）
 * 流程：開場 → 階段一 6 項設備拖到指定位置（放對吸附、放錯彈回）→ 階段二 3 組電力連線（電力流動、生活艙亮燈）
 *       → 階段三 日夜供電測試（白天充電、晚上放電、燈還亮著）→ 結尾呼叫火島、尼尼探頭 → 第二章「原來這裡是土島」（家長 12-06：基地後直接演完）。
 * 不設生命值、倒數；不做電力數值模擬。設備、物資艙、伊格尼震驚／僵住都是家長 12-06 交件的正式圖（生活艙、太陽能板放好時從收合換成展開）。
 * 先做成試玩 #base-test（不寫存檔）；土島地圖（第 0 批）做好後接到第 0 格，完成 ⭐3，基地永久留在地圖上。
 * app.js 呼叫 CGPEarthBase(A) 時把共用工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPEarthBase = function (A) {
    var toast = A.toast, h = A.h, talkSeq = A.talkSeq;
    var N = 'images/fire/npc/';
    var IG = { who: '伊格尼', img: N + 'igni_calm2.webp' }, IG_SAD = { who: '伊格尼', img: N + 'igni_sorry2.webp' }, IG_HUH = { who: '伊格尼', img: N + 'igni_annoyed.webp' };
    var IG_SHOCK = { who: '伊格尼', img: N + 'igni_shock2.webp' }, IG_FREEZE = { who: '伊格尼', img: N + 'igni_freeze2.webp' };   // 640×640 版面同其他頭像
    var NINI = 'images/earth/npc/nini_', NI = { who: '尼尼', img: NINI + 'happy.webp' }, NI_C = { who: '尼尼', img: NINI + 'confused.webp' }, NI_N = { who: '尼尼', img: NINI + 'nervous.webp' }, NAR = { who: '', img: '' };
    function me(child) { return { who: child ? child.name : '我', img: child && A.kidImg ? A.kidImg(child) : '', me: true }; }
    function L(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }

    /** 6 項設備：x、y＝指定位置（場景百分比）；s＝大小（依實際比例：生活艙最大、電池最小）；say＝放好時伊格尼說的話；img＝正式圖；fold＝收合圖（在物資艙裡、放好後換成 img 展開） */
    var B = 'images/earth/base/base_';
    var ITEMS = [
      { id: 'habitat', name: '生活艙', x: 55, y: 50, s: 1.5, img: B + 'habitat.webp', fold: B + 'habitat_folded.webp', say: '生活艙展開了！累了可以進去休息。' },
      { id: 'solar', name: '太陽能板', x: 37, y: 29, s: 1.2, img: B + 'solar.webp', fold: B + 'solar_folded.webp', say: '太陽能板打開了，它會把陽光變成電！' },
      { id: 'battery', name: '儲能電池', x: 27, y: 62, s: 0.7, img: B + 'battery.webp', say: '儲能電池可以把電存起來。' },
      { id: 'antenna', name: '通訊天線', x: 82, y: 64, s: 1, img: B + 'antenna.webp', say: '有了天線，就可以聯絡火島！' },
      { id: 'water', name: '儲水槽', x: 80, y: 30, s: 1.1, img: B + 'water.webp', say: '儲水槽放好了，水一滴都不能浪費。' },
      { id: 'food', name: '食物儲藏箱', x: 52, y: 82, s: 0.8, img: B + 'food.webp', say: '食物放進箱子，才不會被風沙弄髒。' }
    ];
    var WIRES = [['solar', 'battery'], ['battery', 'habitat'], ['battery', 'antenna']];
    var WIRE_TIP = { 'solar-battery': '太陽能板 → 儲能電池', 'battery-habitat': '儲能電池 → 生活艙', 'battery-antenna': '儲能電池 → 通訊天線' };
    var WIRE_SAY = {
      'solar-battery': '太陽能板發的電，會先存進儲能電池！接下來，把儲能電池接到生活艙。',
      'battery-habitat': '電池把電送到生活艙，裡面就會有燈光了！最後，把儲能電池接到通訊天線。',
      'battery-antenna': '天線有電，就可以聯絡火島了！'
    };
    function byId(id) { return ITEMS.filter(function (it) { return it.id === id; })[0]; }
    /** 設備圖；open＝已放好（收合的設備換成展開圖） */
    function art(it, open) { return '<img src="' + h(open || !it.fold ? it.img : it.fold) + '" alt="" draggable="false">'; }

    var CSS = [
      '#earth-base{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:#3b2418;color:#4a2d1c;font-weight:700;user-select:none;-webkit-user-select:none;touch-action:none}',
      '#earth-base .eb-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px;color:#ffe9cf}',
      '#earth-base .eb-top h2{flex:1;margin:0;font-size:19px}',
      '#earth-base .eb-top .eb-step{font-size:13px;padding:3px 10px;border-radius:12px;background:#ffffff22}',
      // 2026-12-06 家長交件正式背景（3:4）：場景固定 3:4，百分比座標才會對準背景上的空地、火箭、大圓石
      '#earth-base .eb-stage{position:relative;flex:none;align-self:center;aspect-ratio:3/4;width:min(calc(100% - 16px),calc((100dvh - 250px) * .75));border-radius:18px;overflow:hidden;background:#c8653d url(images/earth/base/base_ground.webp) center/100% 100% no-repeat}',
      '#earth-base .eb-night{position:absolute;inset:0;z-index:1;pointer-events:none;background:url(images/earth/base/base_ground_night.webp) center/100% 100% no-repeat;opacity:0;transition:opacity .8s}',
      '#earth-base.night .eb-night{opacity:1}',
      '#earth-base svg.eb-wires{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}',
      '#earth-base svg.eb-wires line{stroke:#3a3a3a;stroke-width:1.1;stroke-linecap:round}',
      '#earth-base svg.eb-wires line.flow{stroke:#ffd23f;stroke-dasharray:2 2;animation:ebFlow .6s linear infinite}',
      '#earth-base svg.eb-wires line.flow.rev{animation-direction:reverse}',
      '#earth-base svg.eb-wires line.drag{stroke:#fff;stroke-dasharray:1.5 1.5}',
      '#earth-base.night svg.eb-wires line.solar{stroke:#3a3a3a;animation:none}',
      '#earth-base .eb-slot{position:absolute;width:16%;aspect-ratio:1;transform:translate(-50%,-50%);border:3px dashed #ffe9cfaa;border-radius:50%;background:#00000014;display:flex;align-items:center;justify-content:center;flex-direction:column;z-index:3;padding:0;font:inherit;color:#fff3df}',
      '#earth-base .eb-slot .ghost{display:block;width:78%;opacity:.35;filter:grayscale(1) brightness(1.6)}',
      '#earth-base .eb-slot .ghost img,#earth-base .eb-item img,.eb-float img{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}',
      '#earth-base .eb-slot small{font-size:10px;line-height:1.1;text-shadow:0 1px 2px #0008}',
      '#earth-base .eb-slot.hot{border-color:#ffd23f;background:#ffd23f33}',
      '#earth-base .eb-slot.done{border:none;background:none}',
      '#earth-base .eb-slot.done .ghost{width:128%;opacity:1;filter:drop-shadow(0 4px 3px #0005);animation:ebPop .45s ease-out}',
      '#earth-base .eb-slot.done .ghost img.open{animation:ebOpen .6s ease-out}',
      '#earth-base .eb-slot.done small{display:none}',
      '#earth-base .eb-slot.pick{outline:4px solid #ffd23f;outline-offset:2px;border-radius:50%}',
      '#earth-base .eb-slot.want{border-radius:50%;animation:ebWant 1s ease-in-out infinite alternate}',   /* 現在要接的兩端 */
      '#earth-base svg.eb-wires line.hint{stroke:#ffd23f;stroke-width:.8;stroke-dasharray:1.2 1.8;opacity:.8}',
      '#earth-base .eb-slot.lit .ghost{filter:drop-shadow(0 0 10px #ffe46b) drop-shadow(0 0 4px #fff6b0)}',
      '#earth-base .eb-slot .bar{position:absolute;bottom:-6px;left:22%;right:22%;height:7px;border-radius:4px;background:#0006;overflow:hidden;display:none}',
      '#earth-base .eb-slot .bar i{display:block;height:100%;width:40%;background:#7be06b;transition:width .3s}',
      '#earth-base.power .eb-slot[data-slot=battery] .bar{display:block}',
      '#earth-base.charging .eb-slot[data-slot=battery] .bar i{animation:ebCharge 2.4s linear infinite}',
      '#earth-base.discharging .eb-slot[data-slot=battery] .bar i{animation:ebCharge 2.4s linear infinite reverse;background:#ffb44a}',
      '#earth-base.night .eb-slot[data-slot=solar] .ghost{filter:brightness(.45)}',
      '#earth-base.night .eb-slot:not(.lit) .ghost{filter:brightness(.5)}',
      '#earth-base .eb-tip{margin:6px 10px 0;padding:8px 12px;border-radius:14px;background:#fff8ec;min-height:42px;font-size:16px;line-height:1.35}',
      '#earth-base .eb-tip.warn{background:#ffe2d6;color:#9a3a22}',
      '#earth-base .eb-tray{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:8px;border-radius:16px;background:#6d6f78;box-shadow:inset 0 3px 0 #ffffff33}',
      '#earth-base .eb-tray p{grid-column:1/-1;margin:0;color:#f2f2f2;font-size:13px;display:flex;align-items:center;gap:8px}',
      '#earth-base .eb-tray p img{width:44px;height:40px;object-fit:contain;flex:none}',
      '#earth-base .eb-item{height:66px;border:none;border-radius:12px;background:#9aa0ab;font:inherit;padding:3px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:#fff;touch-action:none;min-width:0}',
      '#earth-base .eb-item img{height:44px}',
      '#earth-base .eb-item small{font-size:10px;line-height:1.1}',
      '#earth-base .eb-item.pick{outline:4px solid #ffd23f}',
      '#earth-base .eb-item.used{visibility:hidden}',
      '#earth-base .eb-acts{display:flex;gap:8px;justify-content:center;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 12px)}',
      '#earth-base .eb-acts .btn{min-width:150px}',
      '.eb-float{position:fixed;z-index:61;pointer-events:none;width:72px;height:72px;transform:translate(-50%,-80%);filter:drop-shadow(0 4px 4px #0006)}',
      '#earth-base.freeze .eb-stage{filter:grayscale(.8)}',
      '#earth-base .eb-peek{position:absolute;left:57.8%;bottom:87.6%;width:15%;z-index:2;transform-origin:50% 100%;animation:ebPeekIn .8s ease-out,ebPeek 1.4s .8s ease-in-out infinite alternate}',   /* 爪子扒在大圓石頂上（家長 12-18：原本浮在石頭上方，往下 2%、晃動角度變小） */
      '#earth-base .eb-peek img{width:100%}',
      '@keyframes ebFlow{to{stroke-dashoffset:-4}}',
      '@keyframes ebPop{0%{transform:scale(.3)}70%{transform:scale(1.15)}100%{transform:scale(1)}}',
      '@keyframes ebOpen{0%{transform:scaleY(.55) scaleX(1.1);opacity:.4}60%{transform:scaleY(1.1)}100%{transform:none;opacity:1}}',
      '@keyframes ebWant{from{box-shadow:0 0 0 2px #ffd23f99,0 0 10px 4px #ffd23f66}to{box-shadow:0 0 0 5px #ffd23f,0 0 22px 10px #ffe46baa}}',
      '@keyframes ebCharge{0%{width:10%}100%{width:95%}}',
      '@keyframes ebPeekIn{from{opacity:0;transform:translateY(25%) scaleY(.6)}to{opacity:1;transform:none}}@keyframes ebPeek{from{transform:rotate(3deg)}to{transform:rotate(-3deg)}}',
      '#base-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#base-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#base-menu h2{margin:0 0 4px}#base-menu p{margin:0 0 12px;font-size:14px}#base-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}'
    ].join('\n');
    function style() { if (document.getElementById('earth-base-css')) return; var s = document.createElement('style'); s.id = 'earth-base-css'; s.textContent = CSS; document.head.appendChild(s); }

    /** 主程式：回傳 Promise<{done:true}>（試玩不寫存檔；接地圖時由呼叫端發 ⭐3） */
    function play(child, opt) {
      opt = opt || {};
      style();
      var el = document.createElement('div');
      el.id = 'earth-base'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '火星前進基地');
      el.innerHTML = '<div class="eb-top"><h2>🏗️ 火星前進基地</h2><span class="eb-step" data-a="step">1／3 建立基地</span></div>' +
        '<div class="eb-stage" data-a="stage">' +
        '<svg class="eb-wires" viewBox="0 0 100 100" preserveAspectRatio="none" data-a="wires"></svg>' +
        ITEMS.map(function (it) { return '<button type="button" class="eb-slot" data-slot="' + it.id + '" style="left:' + it.x + '%;top:' + it.y + '%;width:' + (16 * it.s) + '%" aria-label="' + it.name + '的位置"><span class="ghost">' + art(it) + '</span><small>' + it.name + '</small><span class="bar"><i></i></span></button>'; }).join('') +
        '<div class="eb-night"></div></div>' +
        '<p class="eb-tip" data-a="tip"></p><div data-a="bottom"></div>';
      document.body.appendChild(el);
      var $ = function (s) { return el.querySelector(s); };
      var stage = $('[data-a=stage]'), wiresSvg = $('[data-a=wires]'), bottom = $('[data-a=bottom]');
      function tip(t, warn) { var p = $('[data-a=tip]'); p.textContent = t; p.classList.toggle('warn', !!warn); }
      function step(t) { $('[data-a=step]').textContent = t; }
      function slot(id) { return el.querySelector('[data-slot="' + id + '"]'); }

      // ---------- 階段一：拖曳設備 ----------
      function stageBuild() {
        return new Promise(function (resolve) {
          var placed = {}, pick = null;
          bottom.innerHTML = '<div class="eb-tray"><p><img src="' + B + 'cargo.webp" alt="">火箭物資艙打開了：把設備拖到地上的虛線圈（也可以點設備、再點位置）</p>' +
            ITEMS.map(function (it) { return '<button type="button" class="eb-item" data-item="' + it.id + '">' + art(it) + '<small>' + it.name + '</small></button>'; }).join('') + '</div>';
          tip('把 6 項設備從物資艙搬到地上的虛線圈！');
          function setPick(id) {
            pick = id;
            el.querySelectorAll('.eb-item').forEach(function (b) { b.classList.toggle('pick', b.getAttribute('data-item') === id); });
          }
          function tryPlace(id, target) {
            var it = byId(id);
            if (!target || target.classList.contains('done')) { tip('要放到地上的虛線圈裡喔！', true); return; }
            if (target.getAttribute('data-slot') !== id) {
              tip('這裡不是' + it.name + '的位置，看看圈圈裡的灰色影子！', true); setPick(null);   // 放錯：設備回到物資艙
              target.animate && target.animate([{ transform: 'translate(-50%,-50%) translateX(-6px)' }, { transform: 'translate(-50%,-50%) translateX(6px)' }, { transform: 'translate(-50%,-50%)' }], { duration: 300 });
              return;
            }
            placed[id] = true; target.classList.add('done');
            if (it.fold) setTimeout(function () { var g = target.querySelector('.ghost'); g.innerHTML = art(it, true); g.firstChild.classList.add('open'); }, 380);   // 收合 → 展開
            el.querySelector('[data-item="' + id + '"]').classList.add('used');
            setPick(null);
            var n = Object.keys(placed).length;
            tip('伊格尼：' + it.say + '（' + n + '／6）');
            if (n === ITEMS.length) setTimeout(function () { bottom.innerHTML = ''; resolve(); }, 900);
          }
          var drag = null;
          bottom.addEventListener('pointerdown', function (e) {
            var b = e.target.closest('.eb-item'); if (!b || b.classList.contains('used')) return;
            drag = { id: b.getAttribute('data-item'), x: e.clientX, y: e.clientY, moved: false, float: null };
            try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援就算了 */ }
          });
          bottom.addEventListener('pointermove', function (e) {
            if (!drag) return;
            if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
            if (!drag.moved) {
              drag.moved = true; setPick(null);
              drag.float = document.createElement('div'); drag.float.className = 'eb-float'; drag.float.innerHTML = art(byId(drag.id));
              document.body.appendChild(drag.float);
            }
            drag.float.style.left = e.clientX + 'px'; drag.float.style.top = e.clientY + 'px';
            var t = slotAt(e.clientX, e.clientY);
            el.querySelectorAll('.eb-slot').forEach(function (s) { s.classList.toggle('hot', s === t && !s.classList.contains('done')); });
          });
          function endDrag(e) {
            if (!drag) return;
            var d = drag; drag = null;
            el.querySelectorAll('.eb-slot.hot').forEach(function (s) { s.classList.remove('hot'); });
            if (d.float) d.float.remove();
            if (!d.moved) { setPick(pick === d.id ? null : d.id); if (pick) tip('好，現在點地上「' + byId(d.id).name + '」的位置。'); return; }
            if (e.type === 'pointercancel') return;
            tryPlace(d.id, slotAt(e.clientX, e.clientY));
          }
          bottom.addEventListener('pointerup', endDrag);
          bottom.addEventListener('pointercancel', endDrag);
          stage.addEventListener('click', function (e) {
            if (!pick || !bottom.querySelector('.eb-tray')) return;
            tryPlace(pick, e.target.closest('.eb-slot'));
          });
        });
      }
      /** 手指底下的設備位置（放寬：圈圈外 30% 也算） */
      function slotAt(x, y) {
        var best = null, bd = Infinity;
        el.querySelectorAll('.eb-slot').forEach(function (s) {
          var r = s.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy);
          if (d < r.width * 0.8 && d < bd) { bd = d; best = s; }
        });
        return best;
      }

      // ---------- 階段二：電力連線 ----------
      function lineEl(a, b, cls) {
        var A1 = byId(a), B1 = byId(b), ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        ln.setAttribute('x1', A1.x); ln.setAttribute('y1', A1.y); ln.setAttribute('x2', B1.x); ln.setAttribute('y2', B1.y);
        if (cls) ln.setAttribute('class', cls);
        return ln;
      }
      function stageWire() {
        return new Promise(function (resolve) {
          step('2／3 連接電力');
          // 家長 12-06：一次接一條，現在要接的兩端發亮、中間有虛線預覽；接好一條伊格尼說明用途和下一條
          var n = 0, from = null, drag = null, busy = false, hintLn = null;
          function key(a, b) { for (var i = 0; i < WIRES.length; i++) { var w = WIRES[i]; if ((w[0] === a && w[1] === b) || (w[0] === b && w[1] === a)) return w[0] + '-' + w[1]; } return ''; }
          function cur() { return WIRES[n]; }
          function hint() {
            var w = cur();
            el.querySelectorAll('.eb-slot').forEach(function (s) { var id = s.getAttribute('data-slot'); s.classList.toggle('want', id === w[0] || id === w[1]); });
            if (hintLn) hintLn.remove();
            hintLn = lineEl(w[0], w[1], 'hint'); wiresSvg.insertBefore(hintLn, wiresSvg.firstChild);
            tip('🔌（' + (n + 1) + '／' + WIRES.length + '）把發亮的「' + byId(w[0]).name + '」接到「' + byId(w[1]).name + '」：從一個拖到另一個，或兩個各點一下。');
          }
          hint();
          function connect(a, b) {
            if (!a || !b || a === b || busy) return;
            var k = key(a, b), w = cur();
            if (!k) { tip(byId(a).name + '和' + byId(b).name + '不用接在一起喔！先接發亮的「' + byId(w[0]).name + '」和「' + byId(w[1]).name + '」。', true); return; }
            if (k !== w[0] + '-' + w[1]) {
              var done = WIRES.indexOf(WIRES.filter(function (x) { return x[0] + '-' + x[1] === k; })[0]) < n;
              tip(done ? '這條已經接好了！現在接發亮的「' + byId(w[0]).name + '」和「' + byId(w[1]).name + '」。' : '這條等一下再接，先接發亮的「' + byId(w[0]).name + '」和「' + byId(w[1]).name + '」。', !done);
              return;
            }
            n++;
            if (hintLn) { hintLn.remove(); hintLn = null; }
            el.querySelectorAll('.eb-slot.want').forEach(function (s) { s.classList.remove('want'); });
            wiresSvg.appendChild(lineEl(w[0], w[1], 'w-' + k));
            busy = true;
            talkSeq([L(IG, WIRE_SAY[k])]).then(function () { busy = false; if (n < WIRES.length) hint(); else finish(); });
          }
          function setFrom(id) { from = id; el.querySelectorAll('.eb-slot').forEach(function (s) { s.classList.toggle('pick', s.getAttribute('data-slot') === id); }); }
          function finish() {
            setFrom(null); off();
            wiresSvg.querySelectorAll('line').forEach(function (ln) {
              ln.classList.add('flow'); if (ln.classList.contains('w-solar-battery')) ln.classList.add('solar');
            });
            el.classList.add('power', 'charging');
            ['habitat', 'antenna'].forEach(function (id) { slot(id).classList.add('lit'); });
            tip('⚡ 電流動起來了！生活艙亮燈了！');
            setTimeout(function () {
              talkSeq([L(IG, '太陽能板可以發電，電池則可以將電能儲存起來！')]).then(resolve);
            }, 1300);
          }
          function onDown(e) {
            var s = e.target.closest('.eb-slot'); if (!s) return;
            drag = { id: s.getAttribute('data-slot'), x: e.clientX, y: e.clientY, moved: false, ln: null };
          }
          function onMove(e) {
            if (!drag) return;
            if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
            var r = stage.getBoundingClientRect(), it = byId(drag.id);
            if (!drag.moved) { drag.moved = true; drag.ln = lineEl(drag.id, drag.id, 'drag'); wiresSvg.appendChild(drag.ln); setFrom(null); }
            drag.ln.setAttribute('x1', it.x); drag.ln.setAttribute('y1', it.y);
            drag.ln.setAttribute('x2', (e.clientX - r.left) / r.width * 100); drag.ln.setAttribute('y2', (e.clientY - r.top) / r.height * 100);
          }
          function onUp(e) {
            if (!drag) return;
            var d = drag; drag = null;
            if (d.ln) d.ln.remove();
            if (d.moved) { var t = slotAt(e.clientX, e.clientY); if (t) connect(d.id, t.getAttribute('data-slot')); else if (!busy) hint(); return; }
            if (busy) return;
            if (!from) { setFrom(d.id); tip('好，再點「' + byId(cur()[0] === d.id ? cur()[1] : cur()[0]).name + '」。'); return; }
            var a = from; setFrom(null); connect(a, d.id);
          }
          function onCancel() { if (drag && drag.ln) drag.ln.remove(); drag = null; }
          stage.addEventListener('pointerdown', onDown); stage.addEventListener('pointermove', onMove);
          stage.addEventListener('pointerup', onUp); stage.addEventListener('pointercancel', onCancel);
          function off() { stage.removeEventListener('pointerdown', onDown); stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerup', onUp); stage.removeEventListener('pointercancel', onCancel); }
        });
      }

      // ---------- 階段三：日夜供電測試 ----------
      function stageDayNight() {
        step('3／3 日夜供電測試');
        return talkSeq([L(IG_HUH, '可是到了晚上，沒有太陽光的時候怎麼辦呢？')]).then(function () {
          return new Promise(function (resolve) {
            var seenNight = false;
            bottom.innerHTML = '<div class="eb-acts"><button type="button" class="btn primary" data-a="dn">🌙 切換成晚上</button></div>';
            tip('點按鈕，看看晚上的基地會怎樣。');
            bottom.addEventListener('click', function on(e) {
              if (!e.target.closest('[data-a=dn]')) return;
              var night = !el.classList.contains('night');
              el.classList.toggle('night', night); el.classList.toggle('charging', !night); el.classList.toggle('discharging', night);
              e.target.closest('[data-a=dn]').textContent = night ? '☀️ 切換成白天' : '🌙 切換成晚上';
              if (night) { seenNight = true; tip('🌙 晚上：太陽能板不發電，電池把白天存的電放出來，生活艙還亮著！'); return; }
              tip('☀️ 白天：太陽能板發電，電池又開始充電。');
              if (seenNight) { bottom.removeEventListener('click', on); bottom.innerHTML = ''; setTimeout(function () { talkSeq([L(IG, '原來白天儲存的電能，晚上也可以使用！')]).then(resolve); }, 700); }
            });
          });
        });
      }

      // ---------- 結尾：呼叫火島、尼尼探頭；接著第二章 ----------
      function ending() {
        step('基地完成！');
        tip('🎉 火星前進基地完成！');
        return talkSeq([L(IG, '完成了！這是火星上的第一座基地！'), L(IG, '來試試天線：喂喂，火島，聽得到嗎？'), L(NAR, '（沙沙……「伊格尼？……你們……在哪……」）'),   // 2026-12-10 家長：改回分鏡草稿第 3～9 句（第 7 句是伏筆）
          L(IG, '是洛洛的聲音！……啊，斷掉了。'), L(IG_HUH, '奇怪，從火星打回火島，怎麼這麼快就接通了？'), L(IG, '……一定是我的天線太厲害了！哈哈！'), L(me(child), '（這裡真的是火星嗎？）')]).then(function () {
          var pk = document.createElement('div'); pk.className = 'eb-peek'; pk.innerHTML = '<img src="' + h(NINI + 'peek.webp') + '" alt="岩石後面探出一顆小腦袋">';
          stage.appendChild(pk);
          tip('咦？遠處的岩石後面……');
          return new Promise(function (r) { setTimeout(r, 1400); });
        }).then(function () {
          return talkSeq([L(IG_SHOCK, '天啊！！！'), L(IG_SHOCK, '你看到了嗎？！那裡有生物！'), L(IG_SHOCK, '太不可思議了！我們竟然發現了火星生物！')]);
        });
      }
      // 第二章「原來這裡是土島」（分鏡 3-1 第 4～29 句；家長 12-06：基地後直接演完）
      function chapter2(child) {
        var M = me(child);
        return talkSeq([L(IG_SHOCK, '這可是史上最偉大的科學發現之一啊！'), L(NI_C, '你們在做什麼呀？'), L(IG_SHOCK, '居然還會說話！！！'), L(IG, '火星上竟然存在智慧生命！而且我們還能互相溝通！'),
          L(NI_C, '火星？什麼火星？'), L(IG, '你好！我是來自火島的發明家伊格尼！'), L(IG, '我們搭乘火箭來到火星，進行科學探索！'),
          L(NI_C, '可是……這裡是土島耶。我叫尼尼，就住在附近呀！', { onShow: function () { el.classList.add('freeze'); } }),
          L(IG_FREEZE, '……'), L(IG_FREEZE, '土……土島？', { onShow: function () { el.classList.remove('freeze'); } }), L(NI, '對啊！'),
          L(IG_HUH, '怎麼會這樣？！我的星際導航系統到底是哪裡出了問題？！'), L(IG_SAD, '唉……我還以為自己是第一個發現火星生物的發明家呢……'),
          L(NI, '雖然這裡不是火星，不過還是歡迎你們來到土島！'),
          // 2026-12-06 家長改第 17～30 句（分鏡 3-1）：尼尼先問火箭、提到在學開飛機，伊格尼再叫孩子去看看
          L(IG_HUH, '看來我的火箭導航系統出了問題……可惡，我得回去我的研究實驗室，才能研究到底哪裡出錯。'),
          L(NAR, '（伊格尼口袋裡的石門碎片，忽然亮了起來）'), L(IG, '奧提斯爺爺給的石門碎片亮起來了，就跟上次傳送門發光一樣，難道它要帶我回去火島？'),
          L(IG, '我要回去好好研究導航系統！下一次，我一定要成功抵達真正的火星！'), L(M, '我的碎片……怎麼沒有亮？'), L(IG, '奧提斯爺爺說過，碎片會在需要的時候發光。'),
          L(NI, '你是開火箭過來的嗎？好酷喔！我還在學習怎麼開飛機呢！'), L(M, '你在學習開飛機？'), L(NI_N, '對呀，可是我常常分心……你看起來很有興趣，要去看看嗎？'),
          L(IG, '你就去看看吧，我要先回去火島把火箭導航系統修好才行！以後來火島歡迎再來找我喔！'), L(NAR, '（伊格尼走進光門，回火島去了）'),
          L(NI, '走吧，我正要去飛行學院參加飛行訓練。'), L(NI_N, '我有點擔心自己沒辦法通過飛行訓練。'), L(M, '飛行學院？聽起來好好玩！帶我一起去吧！')]);
      }

      // 2026-12-06 家長定案合併開場（分鏡 2-1b）第 8～10 句；第 1～7 句在降落過場圖 3 上講（js/earth.js）
      var intro = (opt.skipIntro || opt.chapter2Only) ? Promise.resolve() : talkSeq([L(IG, '在正式探索之前，先蓋一座前進基地吧！你願意幫我嗎？', { choices: [{ label: '好，我來幫忙！', val: true, primary: true }] })])   // 有選項的句子要放最後一句（talkSeq 按選項就結束）
        .then(function () { return talkSeq([L(IG, '火箭物資艙打開了！一起把設備搬出來吧！')]); });   // 只演第二章時不建立（不然開場句會疊在第二章上）
      // opt.chapter2Only：基地已經蓋好（中途離開），只演第二章；opt.onBase：基地蓋好、第二章開始前（存檔用）
      var flow = opt.chapter2Only ? Promise.resolve() : intro.then(stageBuild).then(stageWire).then(stageDayNight).then(ending).then(function () { if (opt.onBase) opt.onBase(); });
      return flow.then(function () {
        if (opt.chapter2Only) return talkSeq([L(IG_SHOCK, '天啊！！！'), L(IG_SHOCK, '你看到了嗎？！那裡有生物！'), L(IG_SHOCK, '太不可思議了！我們竟然發現了火星生物！')]).then(function () { return chapter2(child); });
        return opt.noChapter2 ? null : chapter2(child);
      }).then(function () { el.remove(); return { done: true }; });
    }

    // ---------------- 試玩選單 #base-test（不寫存檔） ----------------
    function testMenu() {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'base-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '火星前進基地試玩');
        el.innerHTML = '<div class="card"><h2>🏗️ 火星前進基地（試玩）</h2><p>不會存檔、不給星星。土島地圖做好後接到第 0 格（完成 ⭐3）。設備、尼尼、伊格尼都是正式圖。</p>' +
          '<button type="button" class="btn" data-part="full">🚀 完整版：基地＋第二章「原來這裡是土島」</button>' +
          '<button type="button" class="btn" data-part="base">🏗️ 只玩基地（到尼尼探頭）</button>' +
          '<button type="button" class="btn primary" data-part="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-part]'); if (!b) return;
          var part = b.getAttribute('data-part');
          if (part === 'exit') { el.remove(); resolve(); return; }
          el.hidden = true;
          var r = await play(null, { noChapter2: part === 'base' });
          if (r && r.done) toast('🏗️ 前進基地完成：主線會得到 ⭐3（試玩，不會存檔）', 'pos');
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    return { play: play, testMenu: testMenu, ITEMS: ITEMS, WIRES: WIRES };
  };
})();
