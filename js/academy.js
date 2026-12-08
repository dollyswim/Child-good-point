/* 親子集點 — 土島第 6 批：飛行學院（2026-12-05）
 * 依 docs/earth/EARTH_STORYBOARD_DRAFT.md 第 4 節（第三章）：
 *   第 20 格 訓練一｜飛機保養（2.5D：工具影子板、六項檢查、尼尼分心）
 *   第 30 格 訓練二｜專注飛行（3D：尼尼分心 4 次，要孩子自己修回航線）
 *   第 40 格 訓練三｜綜合飛行（3D）＋飛行學員證典禮
 * 家長 12-05 決定：土島地圖（第 0 批）還沒做，先做成試玩關卡 #academy-test（不寫存檔）；
 *   保養廠、尼尼的圖還沒有，先用程式畫的暫代圖；手機不支援 3D 時直接演結尾、照給星星；學員證加成就徽章「飛行學員」（接上地圖時做）。
 * app.js 呼叫 CGPAcademy(A) 時把共用的工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPAcademy = function (A) {
    var toast = A.toast, h = A.h, talkSeq = A.talkSeq;
    var NINI = 'images/earth/npc/nini_', NINI_IMG = NINI + 'happy.webp';   // 2026-12-06 尼尼正式圖（開心、分心、困惑、緊張、探頭）
    var AX = { who: '阿翔教官', img: 'images/gold/pilot2.webp' }, NI = { who: '尼尼', img: NINI_IMG }, NI_D = { who: '尼尼', img: NINI + 'distracted.webp' }, NI_C = { who: '尼尼', img: NINI + 'confused.webp' }, NI_N = { who: '尼尼', img: NINI + 'nervous.webp' };
    function me(child) { return { who: child ? child.name : '我', img: child && A.kidImg ? A.kidImg(child) : '', me: true }; }
    function L(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }

    var CSS = [
      '#academy-maint{position:fixed;inset:0;z-index:60;background:linear-gradient(#f6e3c8,#e9c9a0);display:flex;flex-direction:column;font-weight:700;color:#4a2d1c;user-select:none;-webkit-user-select:none}',
      '#academy-maint .am-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 6px}',
      '#academy-maint .am-top h2{flex:1;margin:0;font-size:19px}',
      '#academy-maint .am-list{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:0 10px}',
      '#academy-maint .am-list button{border:2px solid #c99a6b;background:#fff8ec;border-radius:10px;padding:4px 0;font:inherit;font-size:12px;color:#7a5236;line-height:1.25}',
      '#academy-maint .am-list button.on{border-color:#e8862f;background:#ffe7b8;color:#4a2d1c}',
      '#academy-maint .am-list button.ok{background:#d9f0c8;border-color:#7bb35a;color:#3c6a26}',
      '#academy-maint .am-list button.flash{animation:amFlash .6s ease-in-out infinite alternate}',
      '#academy-maint .am-stage{position:relative;flex:1;min-height:200px;max-height:360px;margin:8px 10px;border-radius:18px;background:linear-gradient(#cfe7f2 0 62%,#bfa58a 62%);overflow:hidden}',
      '#academy-maint .am-plane{position:absolute;left:50%;top:50%;width:min(96%,440px);aspect-ratio:2/1;transform:translate(-50%,-55%)}',
      '#academy-maint .am-plane svg{position:absolute;inset:0;width:100%;height:100%}',
      '#academy-maint .am-line{position:absolute;left:4%;right:4%;bottom:14%;height:6px;background:repeating-linear-gradient(90deg,#f3c623 0 16px,transparent 16px 26px);border-radius:3px}',
      '#academy-maint .am-hot{position:absolute;transform:translate(-50%,-50%);border:none;background:none;padding:0;font-size:26px;line-height:1;cursor:pointer}',
      '#academy-maint .am-hot.ring{width:46px;height:46px;border-radius:50%;border:3px dashed #e8862f;animation:amPulse 1s ease-in-out infinite}',
      '#academy-maint .am-hot.mud{width:30px;height:22px;border-radius:50%;background:#7a5a3c}',
      '#academy-maint .am-hot.scratch{width:40px;height:8px;border-radius:4px;background:repeating-linear-gradient(45deg,#8c8c8c 0 4px,#d8d8d8 4px 8px)}',
      '#academy-maint .am-gauge{position:absolute;right:10px;top:10px;width:120px;padding:6px 8px;border-radius:12px;background:#fff8ecee;font-size:13px;text-align:center}',
      '#academy-maint .am-gauge i{display:block;position:relative;height:14px;margin-top:4px;border-radius:7px;background:linear-gradient(90deg,#f2b8a8 0 58%,#9fd98a 58% 86%,#f2b8a8 86%)}',
      '#academy-maint .am-gauge b{position:absolute;top:-3px;width:4px;height:20px;background:#4a2d1c;border-radius:2px;transition:left .25s}',
      '#academy-maint .am-tip{margin:0 10px;padding:8px 12px;border-radius:14px;background:#fff8ec;min-height:44px;font-size:16px;line-height:1.35}',
      '#academy-maint .am-tip.warn{background:#ffe2d6;color:#9a3a22}',
      '#academy-maint .am-acts{display:flex;gap:8px;justify-content:center;margin:6px 10px 0}',
      '#academy-maint .am-board{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 10px calc(env(safe-area-inset-bottom,0px) + 12px);padding:10px;border-radius:16px;background:#8b6240}',
      '#academy-maint .am-board p{grid-column:1/-1;margin:0 0 2px;color:#fff3df;font-size:13px}',
      '#academy-maint .am-slot{position:relative;height:62px;border:none;border-radius:12px;background:#a77b55;font-size:34px;padding:0}',
      '#academy-maint .am-slot .sh{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;filter:brightness(0);opacity:.28}',
      '#academy-maint .am-slot .tl{position:relative}',
      '#academy-maint .am-slot small{position:absolute;left:0;right:0;bottom:2px;font-size:11px;color:#fff3df}',
      '#academy-maint .am-slot.empty{outline:3px dashed #ffd84d;outline-offset:-4px}',
      '#academy-maint .am-slot.flash{animation:amFlash .6s ease-in-out infinite alternate}',
      '#academy-maint .am-hand{position:absolute;left:12px;bottom:10px;padding:4px 10px;border-radius:12px;background:#fff8ecee;font-size:15px}',
      '@keyframes amFlash{from{box-shadow:0 0 0 0 #ffb02e}to{box-shadow:0 0 0 5px #ffb02e}}',
      '@keyframes amPulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.12)}}',
      '#academy-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#academy-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#academy-menu h2{margin:0 0 4px}#academy-menu p{margin:0 0 12px;font-size:14px}',
      '#academy-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}',
      '#academy-pass{position:fixed;inset:0;z-index:65;background:#000b;display:flex;align-items:center;justify-content:center;padding:18px}',
      '#academy-pass .pass{width:min(340px,92vw);border-radius:18px;padding:16px 18px;background:linear-gradient(135deg,#2f6f8f,#4fa3c7);color:#fff;box-shadow:0 10px 30px #0008;animation:amPop .5s ease-out}',
      '#academy-pass .pass h3{margin:0 0 10px;font-size:20px}#academy-pass .pass .row{display:flex;gap:12px;align-items:center}',
      '#academy-pass .pass .ph{width:84px;height:96px;border-radius:10px;background:#fff center/cover no-repeat}',
      '#academy-pass .pass dl{margin:0;font-size:14px;line-height:1.6}#academy-pass .pass dt{opacity:.8;font-size:12px}#academy-pass .pass dd{margin:0 0 4px;font-weight:900}',
      '#academy-pass .btn{display:block;margin:16px auto 0}',
      '@keyframes amPop{from{transform:scale(.6) rotate(-6deg);opacity:0}to{transform:none;opacity:1}}'
    ].join('\n');
    function style() {
      if (document.getElementById('academy-style')) return;
      var s = document.createElement('style'); s.id = 'academy-style'; s.textContent = CSS; document.head.appendChild(s);
    }

    // ---------------- 訓練一：飛機保養（第 20 格） ----------------
    var STEPS = ['機身', '輪胎', '螺旋槳', '燃油機油', '控制面', '最終檢查'];
    var TOOLS = [
      { id: 'rag', name: '抹布', icon: '🧽' }, { id: 'patch', name: '貼片', icon: '🩹' }, { id: 'pump', name: '打氣筒', icon: '💨' },
      { id: 'scope', name: '望遠鏡', icon: '🔭' }, { id: 'wrench', name: '扳手', icon: '🔧' }
    ];
    function toolOf(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }
    // 教練機（側面；暫代圖）。熱點位置用百分比，和 SVG 一起縮放
    var PLANE_SVG = '<svg viewBox="0 0 400 200" aria-hidden="true">' +
      '<path d="M40 112 L300 100 Q350 102 352 118 Q350 134 300 136 L60 132 Z" fill="#f4d23a" stroke="#7a5a1a" stroke-width="3"/>' +
      '<path d="M48 112 L20 70 L44 70 L84 108 Z" fill="#e65a3c" stroke="#7a3a1a" stroke-width="3"/>' +
      '<path d="M30 118 L70 118 L66 128 L28 126 Z" fill="#e65a3c" stroke="#7a3a1a" stroke-width="3"/>' +
      '<path d="M140 120 L250 120 L262 146 L120 146 Z" fill="#2f8f6f" stroke="#1f5a46" stroke-width="3"/>' +
      '<path d="M230 100 Q246 74 282 80 L294 100 Z" fill="#bfe6f5" stroke="#4a6a7a" stroke-width="3"/>' +
      '<rect x="350" y="96" width="10" height="44" rx="4" fill="#666"/><ellipse cx="364" cy="118" rx="6" ry="46" fill="#9a9a9a" opacity=".85"/>' +
      '<line x1="280" y1="136" x2="290" y2="168" stroke="#555" stroke-width="5"/><circle cx="292" cy="172" r="14" fill="#333"/><circle cx="292" cy="172" r="5" fill="#bbb"/>' +
      '<line x1="96" y1="132" x2="100" y2="158" stroke="#555" stroke-width="4"/><circle cx="101" cy="162" r="9" fill="#333"/>' +
      '<rect x="196" y="104" width="22" height="12" rx="3" fill="#fff" stroke="#555" stroke-width="2"/></svg>';
    // 熱點：x、y 是在舞台裡的百分比
    var SPOTS = {
      mud0: [37, 58], mud1: [62, 56], mud2: [78, 57], scratch: [26, 62], tire: [73, 86], prop: [91, 59],
      fuel: [52, 55], aileron: [40, 69], tail: [10, 42], wrench: [52, 66]
    };

    function maintenance(child) {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'academy-maint'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', '訓練一：飛機保養');
        var st = { step: 0, hand: null, board: { rag: 1, patch: 1, pump: 1, scope: 1, wrench: 1 }, mud: 3, muds: { mud0: 1, mud1: 1, mud2: 1 }, scratch: 1, air: 20, propOk: false,
          fuelOk: false, fuelOpen: false, ctrl: {}, niniAsk: false, wrenchOnWing: false, ticks: 0, finalOpen: false, need: null, busy: false };
        el.innerHTML = '<div class="am-top"><h2>🔧 訓練一：飛機保養</h2><button type="button" class="btn" data-a="exit">離開</button></div>' +
          '<div class="am-list" data-a="list"></div>' +
          '<div class="am-stage" data-a="stage"><div class="am-line" aria-hidden="true"></div><div class="am-plane">' + PLANE_SVG + '<div data-a="spots"></div></div><div class="am-hand" data-a="hand" hidden></div><div class="am-gauge" data-a="gauge" hidden></div></div>' +
          '<div class="am-tip" data-a="tip" aria-live="polite"></div><div class="am-acts" data-a="acts"></div>' +
          '<div class="am-board" data-a="board"><p>🛠️ 工具影子板：每個工具都有自己的影子</p>' + TOOLS.map(function (t) {
            return '<button type="button" class="am-slot" data-slot="' + t.id + '" aria-label="' + t.name + '"><span class="sh">' + t.icon + '</span><span class="tl">' + t.icon + '</span><small>' + t.name + '</small></button>';
          }).join('') + '</div>';
        document.body.appendChild(el);
        var $ = function (k) { return el.querySelector('[data-a="' + k + '"]'); };
        function tip(text, warn) { var t = $('tip'); t.textContent = text; t.classList.toggle('warn', !!warn); }
        function drawList() {
          $('list').innerHTML = STEPS.map(function (n, i) {
            var done = st.finalOpen ? st.ticks > i : st.step > i, cls = done ? 'ok' : st.step === i ? 'on' : '';
            var flash = (st.niniAsk && i === 2) || (st.finalOpen && st.ticks === i);
            return '<button type="button" data-check="' + i + '" class="' + cls + (flash ? ' flash' : '') + '">' + (done ? '✓' : i + 1) + '<br>' + n + '</button>';
          }).join('');
        }
        function drawBoard() {
          TOOLS.forEach(function (t) {
            var b = el.querySelector('[data-slot="' + t.id + '"]'), here = !!st.board[t.id];
            b.querySelector('.tl').style.visibility = here ? '' : 'hidden';
            b.classList.toggle('empty', !here);
            b.classList.toggle('flash', !here && st.need === t.id);
          });
          $('hand').hidden = !st.hand;
          if (st.hand) $('hand').textContent = '✋ 手上：' + toolOf(st.hand).icon + ' ' + toolOf(st.hand).name;
        }
        function spot(id, cls, label, text) {
          var p = SPOTS[id];
          return '<button type="button" class="am-hot ' + cls + '" data-spot="' + id + '" style="left:' + p[0] + '%;top:' + p[1] + '%" aria-label="' + label + '">' + (text || '') + '</button>';
        }
        function drawSpots() {
          var out = '', s = st.step;
          if (s === 0) {
            Object.keys(st.muds).forEach(function (k) { if (st.muds[k]) out += spot(k, 'mud', '泥點'); });
            if (st.scratch) out += spot('scratch', 'scratch', '小刮痕');
          }
          if (s === 1) out += spot('tire', 'ring', '輪胎');
          if (s === 2 && !st.niniAsk) out += spot('prop', 'ring', '螺旋槳');
          if (s === 3 && !st.fuelOk) out += spot('fuel', 'ring', '油量窗');
          if (s === 4) {
            if (!st.ctrl.aileron) out += spot('aileron', 'ring', '機翼活動片');
            if (!st.ctrl.tail) out += spot('tail', 'ring', '尾翼活動片');
            if (st.wrenchOnWing) out += spot('wrench', '', '機翼上的扳手', '🔧');
          }
          $('spots').innerHTML = out;
          var g = $('gauge');
          g.hidden = !(s === 1 || (s === 3 && st.fuelOpen));
          if (s === 1) g.innerHTML = '輪胎壓力<i><b style="left:' + st.air + '%"></b></i>';
          if (s === 3) g.innerHTML = '油量窗<i><b style="left:80%"></b></i>';
        }
        function drawActs() {
          var acts = '';
          if (st.step === 3 && st.fuelOpen && !st.fuelOk) acts = '<button type="button" class="btn" data-fuel="low">還不夠</button><button type="button" class="btn primary" data-fuel="ok">夠了 ✓</button>';
          $('acts').innerHTML = acts;
        }
        function draw() { drawList(); drawBoard(); drawSpots(); drawActs(); }
        var GUIDE = [
          '第 1 步｜機身：拿抹布把 3 個泥點擦掉，再用貼片補好小刮痕。',
          '第 2 步｜輪胎：拿打氣筒，點輪胎打氣，打到綠色區。',
          '第 3 步｜螺旋槳：站在黃線外，拿望遠鏡看螺旋槳（不要用手摸）。',
          '第 4 步｜燃油、機油：點油量窗，看看油夠不夠。',
          '第 5 步｜控制面：點機翼和尾翼的活動片，看看有沒有裂痕。',
          '第 6 步｜最終檢查'
        ];
        function guide() { tip(GUIDE[st.step]); }
        function needReturn(id) { st.need = id; tip('用完了！把' + toolOf(id).icon + toolOf(id).name + '放回它的影子上。'); draw(); }
        async function next() {
          st.step++; st.need = null; draw();
          if (st.step === 2) {   // 尼尼分心：窗外飛機
            st.busy = true;
            await talkSeq([L(NI_D, '哇！窗外有飛機飛過去！'), L(NI_C, '咦……我們做到第幾步了？')]);
            st.busy = false; st.niniAsk = true; tip('看看檢查清單：現在做到第幾步？點閃閃的那一步。'); draw(); return;
          }
          if (st.step === 5) { finalStep(); return; }
          guide();
        }
        async function finalStep() {
          st.busy = true;
          for (;;) {
            var v = await talkSeq([L(NI, '都做完了吧？跳過最後檢查好了！', { choices: [{ label: '好啊，跳過吧！', val: 'skip' }, { label: '我們再檢查一次！', val: 'check', primary: true }] })]);
            if (v === 'check') break;
            await talkSeq([L(AX, '等等！最後檢查最容易發現漏掉的東西。')]);
          }
          st.busy = false; st.finalOpen = true; st.ticks = 0;
          tip('照清單一項一項打勾：點閃閃的那一步。'); draw();
        }
        async function done() {
          st.busy = true; tip('✅ 六項檢查都完成，工具也都在影子上！');
          await talkSeq([L(NI, '原來看清單，就知道自己做到哪裡了！'), L(AX, '沒錯。工具歸位、清單打勾，就不怕分心漏掉。'), L(AX, '保養合格！接下來就是飛行訓練了！')]);
          el.remove(); resolve({ done: true });
        }
        function wrong(text) { tip(text, true); if (st.hand) { st.board[st.hand] = 1; st.hand = null; } draw(); }
        function use(id) {   // 點了飛機上的地方
          var s = st.step, hand = st.hand;
          if (s === 0 && /^mud/.test(id)) {
            if (hand !== 'rag') return wrong(hand ? '拿錯工具囉！擦泥點要用抹布🧽。工具先放回影子板。' : '先從工具牆拿抹布🧽。');
            if (!st.muds[id]) return;
            st.muds[id] = 0; st.mud--; if (st.mud > 0) { tip('擦掉了！還有 ' + st.mud + ' 個泥點。'); draw(); return; }
            return needReturn('rag');
          }
          if (s === 0 && id === 'scratch') {
            if (st.mud > 0) return tip('先把泥點擦乾淨，再補刮痕。');
            if (hand !== 'patch') return wrong(hand ? '拿錯工具囉！補刮痕要用貼片🩹。' : '從工具牆拿貼片🩹。');
            st.scratch = 0; return needReturn('patch');
          }
          if (s === 1 && id === 'tire') {
            if (hand !== 'pump') return wrong(hand ? '拿錯工具囉！打氣要用打氣筒💨。' : '從工具牆拿打氣筒💨。');
            st.air = Math.min(72, st.air + 17); draw();
            if (st.air >= 60) return needReturn('pump');
            return tip('打氣中……再點一下！指針要到綠色區。');
          }
          if (s === 2 && id === 'prop') {
            if (!hand) return tip('螺旋槳不要用手摸！站在黃線外，用望遠鏡🔭看。', true);
            if (hand !== 'scope') return wrong('拿錯工具囉！看螺旋槳要用望遠鏡🔭，站在黃線外。');
            st.propOk = true; tip('🔭 仔細看……螺旋槳沒有裂痕！'); return needReturn('scope');
          }
          if (s === 3 && id === 'fuel') {
            if (hand) return wrong('看油量窗不用工具，直接點就好。');
            st.fuelOpen = true; tip('油量窗打開了：指針在哪裡？油夠不夠？'); draw(); return;
          }
          if (s === 4 && (id === 'aileron' || id === 'tail' || id === 'wrench')) {
            if (st.wrenchOnWing && id === 'wrench') { st.wrenchOnWing = false; st.hand = 'wrench'; st.need = 'wrench'; tip('拿起扳手了！把它放回影子板上空的那一格。'); draw(); return; }
            if (hand) return wrong('看活動片不用工具，直接點就好。');
            st.ctrl[id] = 1; tip((id === 'aileron' ? '機翼' : '尾翼') + '的活動片：沒有裂痕 ✓'); draw();
            if (st.ctrl.aileron && st.ctrl.tail) niniWrench();
          }
        }
        async function niniWrench() {   // 尼尼把扳手放在機翼上就走了
          st.busy = true; st.board.wrench = 0;
          await talkSeq([L(NI_D, '我剛剛拿扳手看了一下機翼～'), L(NI_D, '我去喝水喔！')]);
          st.busy = false; st.wrenchOnWing = true; st.need = 'wrench';
          tip('咦？影子板上空了一格！工具跑去哪裡了？找到它，放回影子上。'); draw();
        }
        el.addEventListener('click', async function (e) {
          if (st.busy) return;
          var t = e.target.closest('[data-a="exit"],[data-slot],[data-spot],[data-check],[data-fuel]');
          if (!t) return;
          if (t.matches('[data-a="exit"]')) { el.remove(); resolve({ done: false }); return; }
          if (t.hasAttribute('data-slot')) {
            var id = t.getAttribute('data-slot');
            if (st.hand === id) {   // 放回影子
              st.board[id] = 1; st.hand = null;
              if (st.need === id) {
                st.need = null;
                if (st.step === 0 && st.scratch) { tip('抹布歸位了！接著拿貼片🩹補小刮痕。'); draw(); return; }
                if (st.step === 4 && !st.wrenchOnWing) { tip('扳手回家了！影子板滿滿的。'); draw(); await new Promise(function (r) { setTimeout(r, 500); }); next(); return; }
                draw(); next(); return;
              }
              tip('放回影子上了。'); draw(); return;
            }
            if (st.hand) { tip('這不是' + toolOf(st.hand).name + '的影子喔！找一樣形狀的影子。', true); return; }
            if (!st.board[id]) { tip(id === 'wrench' ? '扳手不在影子上……看看飛機上有沒有？' : '這裡空空的。'); return; }
            if (st.need) { tip('先把' + toolOf(st.need).name + '放回影子上，再拿別的工具。', true); return; }
            st.board[id] = 0; st.hand = id; tip('拿起' + toolOf(id).icon + toolOf(id).name + '了。'); draw(); return;
          }
          if (t.hasAttribute('data-spot')) { use(t.getAttribute('data-spot')); return; }
          if (t.hasAttribute('data-fuel')) {
            if (t.getAttribute('data-fuel') === 'low') { tip('看看指針：已經在綠色區（夠了）喔！', true); return; }
            st.fuelOk = true; st.fuelOpen = false; tip('燃油、機油都夠了 ✓'); draw(); next(); return;
          }
          if (t.hasAttribute('data-check')) {
            var k = Number(t.getAttribute('data-check'));
            if (st.niniAsk) {
              if (k !== 2) { tip('看清單：打勾的是做完的，閃閃的那一步才是現在要做的。', true); return; }
              st.niniAsk = false; st.busy = true; draw();
              await talkSeq([L(NI, '第 3 步：螺旋槳！我想起來了！')]);
              st.busy = false; guide(); draw(); return;
            }
            if (st.finalOpen) {
              if (k !== st.ticks) { tip('一步一步來：先打勾第 ' + (st.ticks + 1) + ' 步。', true); return; }
              st.ticks++; draw();
              if (st.ticks < STEPS.length) { tip('✓ ' + STEPS[k] + '：檢查過了。'); return; }
              done(); return;
            }
          }
        });
        draw(); st.busy = true;
        talkSeq([L(AX, '咦？你不是之前搭過我專機的小冒險家嗎？'), L(AX, '我現在是飛行學院的教官。歡迎你們！'), L(AX, '開飛機之前，第一件事是檢查飛機。'),
          L(AX, '照著清單一步一步做，一步都不能跳過。'), L(AX, '工具牆上的每個工具，都有自己的影子。'), L(AX, '用完放回影子上，少了哪一個，一眼就看得出來！')
        ]).then(function () { st.busy = false; guide(); });
      });
    }

    // ---------------- 訓練二、三：3D 飛行 ----------------
    function loadFlight() {
      var base = document.baseURI;
      return Promise.all([import(new URL('js/flight/game.js', base).href), import(new URL('js/flight/flight.js', base).href)]);
    }
    var FOCUS_LINES = {
      birds: { say: '尼尼：哇，好多鳥！牠們要飛去哪裡？', fixed: '我：尼尼，我們原本的任務是什麼？　尼尼：穿過下一個圈圈！' },
      plane: { say: '尼尼：那架飛機好帥！', fixed: '尼尼：專心，專心！' },
      balloon: { say: '尼尼：熱氣球耶！好想坐坐看！', fixed: '尼尼：啊，又分心了！回到航線！' },
      train: { say: '尼尼：下面有小火車！', fixed: '尼尼：我發現自己分心了，回來！' }
    };
    var CHEER = ['阿翔：再試一次！每次都會比上一次更穩。', '尼尼：沒關係，我們從這個圈圈重新開始！', '阿翔：慢慢來，看著前面的圈圈。'];
    /** 飛一次：回傳 'completed'｜'exited'｜'nogl'（不支援 3D：直接演結尾） */
    async function fly(kind) {
      var mods;
      try { mods = await loadFlight(); } catch (e) { return 'nogl'; }
      var game = mods[0], F = mods[1];
      var lesson = kind === 'focus'
        ? { name: '訓練二：專注飛行', level: 'kid', assist: false, distractions: F.FOCUS_EVENTS, lines: FOCUS_LINES,
          intro: '尼尼坐前座，你坐後座幫忙。尼尼分心時飛機會偏掉，要你自己用搖桿把飛機修回航線，再穿過金環！' }
        : { name: '訓練三：綜合飛行', level: 'kid', assist: true, cheer: CHEER,
          intro: '綜合飛行：從高原出發，穿過峽谷和瀑布，最後飛過彩虹隧道！阿翔教官會在旁邊遠端幫忙。' };
      var res = await game.open({ lesson: lesson, title: kind === 'focus' ? '🛩️ 訓練二：專注飛行' : '🛩️ 訓練三：綜合飛行', sound: A.soundOn ? A.soundOn() : false });
      if (res.outcome === 'completed') return 'completed';
      if (res.outcome === 'error') return 'nogl';
      return 'exited';
    }
    async function focusFlight(child) {
      await talkSeq([L(AX, '今天由尼尼坐前座，冒險者坐後座幫忙。'), L(AX, '飛機會自己往前飛，你們要讓它穿過每一個圈圈。'), L(NI_N, '我……我會努力不分心的！')]);
      var r = await fly('focus');
      if (r === 'exited') return { done: false };
      if (r === 'nogl') toast('這支手機不支援 3D 畫面，直接看訓練結果～');
      await talkSeq([L(AX, '分心不可怕。發現自己分心，再回到原本的任務，這就是專注的練習。'), L(NI, '發現分心……再回到原本的任務。我記住了！')]);
      return { done: true, nogl: r === 'nogl' };
    }
    async function finalFlight(child) {
      await talkSeq([L(AX, '最後一項：綜合飛行！'), L(AX, '從高原出發，穿過峽谷、瀑布，再飛過彩虹隧道。'), L(NI, '我們一起加油！')]);
      var r = await fly('final');
      if (r === 'exited') return { done: false };
      if (r === 'nogl') toast('這支手機不支援 3D 畫面，直接看訓練結果～');
      await ceremony(child);
      return { done: true, nogl: r === 'nogl' };
    }
    // ---------------- 飛行學員證典禮 ----------------
    function passCard(child) {
      style();
      return new Promise(function (resolve) {
        var d = new Date(), el = document.createElement('div');
        el.id = 'academy-pass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '飛行學員證');
        var photo = child && A.kidImg ? A.kidImg(child) : '';
        el.innerHTML = '<div><div class="pass"><h3>🪪 土島飛行學院｜學員證</h3><div class="row"><div class="ph" style="' + (photo ? 'background-image:url(' + h(photo) + ')' : '') + '">' + (photo ? '' : '<span style="font-size:52px;display:block;text-align:center;line-height:96px">🧑‍✈️</span>') + '</div>' +
          '<dl><dt>學員</dt><dd data-a="name">' + h(child ? child.name : '小冒險家') + '</dd><dt>完成訓練</dt><dd>保養・專注飛行・綜合飛行</dd><dt>發證日期</dt><dd>' + d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '</dd></dl></div></div>' +
          '<button type="button" class="btn primary" data-a="ok">收下學員證</button></div>';
        el.addEventListener('click', function (e) { if (e.target.closest('[data-a="ok"]')) { el.remove(); resolve(); } });
        document.body.appendChild(el);
      });
    }
    async function ceremony(child) {
      await talkSeq([L(AX, '恭喜你們完成三項入門訓練！'), L(AX, '這是你們的飛行學員證！')]);
      await passCard(child);
      await talkSeq([L(NI, '我做到了！我真的做到了！'), L(AX, '不過，學員證是「學習開飛機」的第一步喔。'), L(AX, '真正的民航機師，要學很多知識，還要累積很長的飛行時間。'),
        L(AX, '有些地方的規定，要飛到大約一千五百個小時呢！'), L(me(child), '一千五百個小時！要練習好久好久！'), L(AX, '對。所以每一次練習都很重要。')]);
    }

    // ---------------- 試玩選單 #academy-test（不寫存檔） ----------------
    function testMenu() {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'academy-menu'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '飛行學院試玩');
        el.innerHTML = '<div class="card"><h2>🛩️ 土島飛行學院（試玩）</h2><p>不會存檔、不給星星。正式關卡在土島第 20、30、40 格。</p>' +
          '<button type="button" class="btn" data-part="all">🛩️ 完整版：訓練一 → 二 → 三＋學員證（第 20、30、40 格）</button>' +
          '<button type="button" class="btn" data-part="maint">🔧 訓練一：飛機保養（第 20 格）</button>' +
          '<button type="button" class="btn" data-part="focus">👀 訓練二：專注飛行（第 30 格）</button>' +
          '<button type="button" class="btn" data-part="final">🌈 訓練三：綜合飛行＋學員證（第 40 格）</button>' +
          '<button type="button" class="btn" data-part="pass">🪪 只看學員證典禮</button>' +
          '<button type="button" class="btn primary" data-part="exit" style="text-align:center">離開</button></div>';
        el.addEventListener('click', async function (e) {
          var b = e.target.closest('[data-part]'); if (!b) return;
          var part = b.getAttribute('data-part');
          if (part === 'exit') { el.remove(); resolve(); return; }
          el.hidden = true;
          // 2026-12-08 家長：完整版三項連著玩；中途離開就停在那一項
          var r = part === 'all' ? ((await maintenance(null) || {}).done && (await focusFlight(null) || {}).done ? await finalFlight(null) : { done: false }) :
            part === 'maint' ? await maintenance(null) : part === 'focus' ? await focusFlight(null) : part === 'final' ? await finalFlight(null) : (await ceremony(null), { done: true });
          if (r && r.done) toast({ all: '🛩️ 三項訓練都完成：主線會得到 ⭐3×3＋飛行學員證＋成就「飛行學員」', maint: '🔧 訓練一完成：主線會得到 ⭐3', focus: '👀 訓練二完成：主線會得到 ⭐3', final: '🪪 訓練三完成：主線會得到 ⭐3＋飛行學員證＋成就「飛行學員」', pass: '🪪 學員證典禮' }[part] + '（試玩，不會存檔）', 'pos');
          el.hidden = false;
        });
        document.body.appendChild(el);
      });
    }

    return { maintenance: maintenance, focusFlight: focusFlight, finalFlight: finalFlight, ceremony: ceremony, testMenu: testMenu, FOCUS_LINES: FOCUS_LINES };
  };
})();
