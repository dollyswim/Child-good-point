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

    var ART = 'images/earth/academy/';   // 2026-12-08 訓練一正式圖（土島的圖不放 SHELL）
    var CSS = [
      // 2026-12-08 訓練一換正式圖：保養廠背景（4:3）上疊教練機、泥點、熱點；工具影子板用木板底圖，影子用工具圖塗黑變淡
      '#academy-maint{position:fixed;inset:0;z-index:60;background:linear-gradient(#f6e3c8,#e9c9a0);display:flex;flex-direction:column;font-weight:700;color:#4a2d1c;user-select:none;-webkit-user-select:none;overflow:hidden}',
      '#academy-maint .am-top{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px 4px}',
      '#academy-maint .am-top h2{flex:1;margin:0;font-size:18px}',
      '#academy-maint .am-list{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:0 10px}',
      '#academy-maint .am-list button{border:2px solid #c99a6b;background:#fff8ec;border-radius:10px;padding:3px 0;font:inherit;font-size:12px;color:#7a5236;line-height:1.25}',
      '#academy-maint .am-list button.on{border-color:#e8862f;background:#ffe7b8;color:#4a2d1c}',
      '#academy-maint .am-list button.ok{background:#d9f0c8;border-color:#7bb35a;color:#3c6a26}',
      '#academy-maint .am-list button.flash{animation:amFlash .6s ease-in-out infinite alternate}',
      '#academy-maint .am-stage{position:relative;flex:none;width:min(calc(100vw - 20px),calc((100dvh - 330px) * 4 / 3),640px);aspect-ratio:4/3;margin:6px auto 0;border-radius:16px;overflow:hidden;background:#d9c2a2 url(' + ART + 'maint_bg.webp) center/cover no-repeat}',
      '#academy-maint .am-plane{position:absolute;left:7%;width:86%;top:27.5%;aspect-ratio:1200/581}',
      '#academy-maint .am-plane>img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
      '#academy-maint .am-hot{position:absolute;transform:translate(-50%,-50%);border:none;background:none;padding:0;line-height:1;cursor:pointer}',
      '#academy-maint .am-hot.ring{width:44px;height:44px;border-radius:50%;border:3px dashed #ff8a1f;background:#fff3;animation:amPulse 1s ease-in-out infinite}',
      '#academy-maint .am-hot.mud{width:var(--w);aspect-ratio:1}',
      '#academy-maint .am-hot.mud img{width:100%;height:100%;object-fit:contain;transform:rotate(var(--r));pointer-events:none}',
      '#academy-maint .am-hot.scratch{width:10%;height:22px}',
      '#academy-maint .am-hot.scratch::before{content:"";position:absolute;inset:0;background:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 60 16%22%3E%3Cpath d=%22M2 12 L14 7 L22 10 L36 4 L46 7 L58 2%22 stroke=%22%23fff%22 stroke-width=%224%22 fill=%22none%22 stroke-linecap=%22round%22 opacity=%22.6%22/%3E%3Cpath d=%22M2 12 L14 7 L22 10 L36 4 L46 7 L58 2%22 stroke=%22%23584a3a%22 stroke-width=%222.6%22 fill=%22none%22 stroke-linecap=%22round%22/%3E%3Cpath d=%22M10 15 L20 11 L30 13 L40 9%22 stroke=%22%237a6a58%22 stroke-width=%221.3%22 fill=%22none%22 stroke-linecap=%22round%22/%3E%3C/svg%3E") center/contain no-repeat}',   // 刮痕：程式畫的鋸齒細線
      '#academy-maint .am-tapeon{position:absolute;width:12%;height:5.5%;transform:translate(-50%,-50%) rotate(-8deg);border-radius:2px;background:linear-gradient(#f4f6f8,#b9c0c7 55%,#e7eaee);box-shadow:0 1px 2px #0005;pointer-events:none}',
      '#academy-maint .am-hot.wr{width:13%;aspect-ratio:1}',
      '#academy-maint .am-hot.wr img{width:100%;height:100%;object-fit:contain;transform:rotate(-20deg);filter:drop-shadow(0 0 5px #ffd84d);pointer-events:none}',
      '#academy-maint .am-gauge{position:absolute;right:2%;top:2%;width:27%;aspect-ratio:566/640;background:url(' + ART + 'gauge_tire.webp) center/contain no-repeat;filter:drop-shadow(0 2px 4px #0006)}',
      '#academy-maint .am-gauge b{position:absolute;left:calc(50% - 2px);top:16%;width:4px;height:28%;border-radius:2px;background:#33261c;transform-origin:50% 100%;transition:transform .45s cubic-bezier(.3,1.4,.6,1)}',
      '#academy-maint .am-gauge b::after{content:"";position:absolute;left:-5px;bottom:-7px;width:14px;height:14px;border-radius:50%;background:#33261c}',
      '#academy-maint .am-dip{position:absolute;left:50%;top:3%;transform:translateX(-50%);width:64%;padding:6px 10px 8px;border-radius:12px;background:#fff8ecf2;box-shadow:0 2px 6px #0005;font-size:13px;text-align:center}',
      '#academy-maint .am-dip i{display:block;position:relative;height:16px;margin:26px 4px 0 10px;border-radius:8px 3px 3px 8px;background:linear-gradient(90deg,#e05a4a 0 25%,#5cb85c 25% 60%,#e05a4a 60% 85%,#c9ced3 85%)}',
      '#academy-maint .am-dip i::before{content:"";position:absolute;left:0;top:3px;bottom:3px;width:var(--oil);border-radius:6px 4px 4px 6px;background:repeating-linear-gradient(90deg,#4a2c0ccc 0 6px,#6b4214cc 6px 9px);box-shadow:0 0 0 1px #fff8}',   /* 沾到油的那一段：深褐色油漬 */
      '#academy-maint .am-dip i::after{content:"";position:absolute;right:-12px;top:-4px;width:16px;height:16px;border:4px solid #9aa1aa;border-radius:50%;box-sizing:border-box;background:none}',   /* 油尺的拉環：灰色，不要和油的位置搞混（家長 12-18） */
      '#academy-maint .am-dip i em{position:absolute;left:var(--oil);bottom:calc(100% + 1px);transform:translateX(-50%);padding:1px 7px 0;border-radius:8px;background:#4a2c0c;color:#fff;font-style:normal;font-size:12px;font-weight:700;white-space:nowrap}',
      '#academy-maint .am-dip i em::after{content:"";position:absolute;left:50%;top:100%;margin-left:-5px;border:5px solid transparent;border-top-color:#4a2c0c}',   /* 「油到這裡」指示：家長 12-18 原本的黑線和拉環很像，看不出油在哪 */
      '#academy-maint .am-dip small{display:block;position:relative;height:14px;margin:3px 4px 0 10px;font-size:11px;color:#7a5236}',
      '#academy-maint .am-dip small span{position:absolute;transform:translateX(-50%);white-space:nowrap}',
      '#academy-maint .am-tip{margin:6px 10px 0;padding:7px 12px;border-radius:14px;background:#fff8ec;min-height:42px;font-size:16px;line-height:1.35}',
      '#academy-maint .am-tip.warn{background:#ffe2d6;color:#9a3a22}',
      '#academy-maint .am-acts{display:flex;gap:8px;justify-content:center;margin:6px 10px 0}',
      '#academy-maint .am-acts:empty{display:none}',
      '#academy-maint .am-board{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin:6px 10px calc(env(safe-area-inset-bottom,0px) + 10px);padding:8px 10px 6px;border-radius:14px;background:#a5713f url(' + ART + 'maint_board.webp) center/cover no-repeat;box-shadow:inset 0 0 0 3px #6b4423}',
      '#academy-maint .am-board p{grid-column:1/-1;justify-self:start;margin:0 0 2px;padding:1px 8px;border-radius:8px;background:#4a2d1cc0;color:#fff3df;font-size:12px}',
      '#academy-maint .am-slot{position:relative;height:66px;border:none;border-radius:10px;background:#fff2;padding:0 0 14px}',
      '#academy-maint .am-slot img{position:absolute;left:6%;right:6%;top:3px;width:88%;height:calc(100% - 20px);object-fit:contain;pointer-events:none}',
      '#academy-maint .am-slot img.sh{filter:brightness(0);opacity:.3}',
      '#academy-maint .am-slot small{position:absolute;left:0;right:0;bottom:1px;font-size:11px;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #4a2d1c}',
      '#academy-maint .am-slot.empty{outline:3px dashed #ffd84d;outline-offset:-3px}',
      '#academy-maint .am-slot.flash{animation:amFlash .6s ease-in-out infinite alternate}',
      // 手機比較高時：影子板排成 3×2、工具放大，貼在畫面下方（手指好按）
      '@media (min-height:700px){#academy-maint .am-board{grid-template-columns:repeat(3,1fr);gap:6px 10px;margin-top:auto}#academy-maint .am-slot{height:78px}}',
      '#academy-maint .am-hand{position:absolute;left:2%;bottom:3%;display:flex;align-items:center;gap:4px;padding:3px 10px 3px 6px;border-radius:12px;background:#fff8ecee;font-size:14px}',
      '#academy-maint .am-hand img{width:30px;height:30px;object-fit:contain}',
      '#academy-maint .am-fly{position:fixed;z-index:3;width:64px;height:64px;object-fit:contain;pointer-events:none;filter:drop-shadow(0 3px 4px #0006)}',
      '#academy-maint .am-fly.light{filter:drop-shadow(0 0 10px #fff27a) drop-shadow(0 0 18px #ffe14d)}',
      '@keyframes amFlash{from{box-shadow:0 0 0 0 #ffb02e}to{box-shadow:0 0 0 5px #ffb02e}}',
      '@keyframes amPulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.12)}}',
      '#academy-menu{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}',
      '#academy-menu .card{background:#fff8ec;border-radius:20px;padding:18px;max-width:380px;width:100%;color:#4a2d1c}',
      '#academy-menu h2{margin:0 0 4px}#academy-menu p{margin:0 0 12px;font-size:14px}',
      '#academy-menu .btn{display:block;width:100%;margin:8px 0;text-align:left}',
      '#academy-pass{position:fixed;inset:0;z-index:65;background:#000b;display:flex;align-items:center;justify-content:center;padding:18px}',
      '#academy-pass .pass{width:min(340px,92vw);border-radius:18px;padding:16px 18px;background:linear-gradient(135deg,var(--c,#9bd5ff),color-mix(in srgb,var(--c,#9bd5ff) 55%,#fff));border:3px solid #fff;color:#3a2a1c;box-shadow:0 10px 30px #0008;animation:amPop .5s ease-out}',
      '#academy-pass .pass h3{margin:0 0 10px;font-size:20px}#academy-pass .pass .row{display:flex;gap:12px;align-items:center}',
      '#academy-pass .pass .ph{position:relative;flex:none;width:88px;height:100px;border-radius:12px;background:#fff center 20%/cover no-repeat;box-shadow:0 0 0 3px #fff,0 3px 8px #0003}',
      '#academy-pass .pass .ph .bd{position:absolute;right:-10px;bottom:-10px;width:36px;height:36px;border-radius:50%;background:#fff;box-shadow:0 2px 5px #0004;display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1}',
      '#academy-pass .pass dl{margin:0;font-size:14px;line-height:1.6}#academy-pass .pass dt{opacity:.75;font-size:12px}#academy-pass .pass dd{margin:0 0 4px;font-weight:900}',
      '#academy-pass .btn{display:block;margin:16px auto 0}',
      '@keyframes amPop{from{transform:scale(.6) rotate(-6deg);opacity:0}to{transform:none;opacity:1}}'
    ].join('\n');
    function style() {
      if (document.getElementById('academy-style')) return;
      var s = document.createElement('style'); s.id = 'academy-style'; s.textContent = CSS; document.head.appendChild(s);
    }

    // ---------------- 訓練一：飛機保養（第 20 格） ----------------
    // 2026-12-08 家長決定：全部換正式圖（images/earth/academy/）、改成真實的 6 樣工具，
    //   開場阿翔先把 6 樣工具各示範一次（每次都示範，可以跳過）。分鏡見 EARTH_STORYBOARD_DRAFT.md 4-2。
    var STEPS = ['機身', '輪胎', '螺旋槳', '燃油機油', '控制面', '最終檢查'];
    var TOOLS = [
      { id: 'rag', name: '抹布' }, { id: 'tape', name: '修補膠帶' }, { id: 'inflator', name: '打氣機' },
      { id: 'flashlight', name: '手電筒' }, { id: 'dipstick', name: '油尺' }, { id: 'wrench', name: '扳手' }
    ];
    function toolOf(id) { return TOOLS.filter(function (t) { return t.id === id; })[0]; }
    function toolImg(id) { return ART + 'tool_' + id + '.webp'; }
    function short(id) { var n = toolOf(id).name; return n === '修補膠帶' ? '膠帶' : n; }
    // 熱點：x、y 是在教練機圖裡的百分比（圖 1200×581，機頭朝右），和圖一起縮放
    var SPOTS = {
      mud0: [62, 50], mud1: [23, 62], mud2: [80, 47], scratch: [48.7, 47.5], tire: [73.5, 88.5], prop: [94.7, 37],
      fuel: [40, 56], aileron: [48.7, 69], tail: [5, 43], wrench: [59, 67.6], line: [93, 105]
    };
    var MUD = { mud0: [11, '0deg'], mud1: [9, '70deg'], mud2: [8, '-40deg'] };   // 寬度（飛機寬的 %）、旋轉
    // 阿翔開場示範（2026-12-08 家長定案的台詞）：工具從影子板飛到要用的地方，做一下動作再飛回來
    var DEMO = [
      { id: 'rag', at: 'mud0', text: '機身有泥巴，就用抹布輕輕擦掉。', act: 'rub' },
      { id: 'tape', at: 'scratch', text: '看到小刮痕，先貼上修補膠帶，之後再請維修人員檢查。', act: 'press' },
      { id: 'inflator', at: 'tire', text: '把打氣機接到輪胎上，看壓力表，指針到綠色就停。', act: 'gauge' },
      { id: 'flashlight', at: 'line', text: '螺旋槳不能用手摸。站在黃線外，用手電筒照，看看有沒有缺口。', act: 'light' },
      { id: 'dipstick', at: 'fuel', text: '把油尺插進油箱再拉出來，油在綠色那一段，就是剛剛好。', act: 'dip' },
      { id: 'wrench', at: 'wrench', text: '扳手是用來鎖緊螺絲的。工具用完一定要放回影子上，絕對不能留在飛機上！', act: 'turn' }
    ];
    var ASSETS = ['maint_bg', 'maint_plane', 'maint_board', 'maint_mud', 'gauge_tire'].map(function (n) { return ART + n + '.webp'; })
      .concat(TOOLS.map(function (t) { return toolImg(t.id); }));
    function assets() { return ASSETS.slice(); }
    // 壓力表：air 0～100 → 指針角度（0 度朝上、順時針）；綠色區約 -35～75 度
    function needle(air) { return -130 + air * 2.6; }

    function maintenance(child) {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.id = 'academy-maint'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', '訓練一：飛機保養');
        var st = { step: 0, hand: null, board: { rag: 1, tape: 1, inflator: 1, flashlight: 1, dipstick: 1, wrench: 1 }, mud: 3, muds: { mud0: 1, mud1: 1, mud2: 1 }, scratch: 1, air: 0, propOk: false,
          fuelOk: false, fuelOpen: false, ctrl: {}, niniAsk: false, wrenchOnWing: false, ticks: 0, finalOpen: false, need: null, busy: false, gauge: false, dip: false };
        var demo = { on: false, skip: false, wake: null };
        el.innerHTML = '<div class="am-top"><h2>🔧 訓練一：飛機保養</h2><button type="button" class="btn small" data-a="skipdemo" hidden>跳過示範 ⏭</button><button type="button" class="btn" data-a="exit">離開</button></div>' +
          '<div class="am-list" data-a="list"></div>' +
          '<div class="am-stage" data-a="stage"><div class="am-plane" data-a="plane"><img src="' + ART + 'maint_plane.webp" alt="教練機"><div data-a="spots"></div></div>' +
          '<div class="am-hand" data-a="hand" hidden></div><div class="am-gauge" data-a="gauge" hidden><b></b></div><div class="am-dip" data-a="dip" hidden></div></div>' +
          '<div class="am-tip" data-a="tip" aria-live="polite"></div><div class="am-acts" data-a="acts"></div>' +
          '<div class="am-board" data-a="board"><p>🛠️ 工具影子板：每個工具都有自己的影子</p>' + TOOLS.map(function (t) {
            return '<button type="button" class="am-slot" data-slot="' + t.id + '" aria-label="' + t.name + '"><img class="sh" src="' + toolImg(t.id) + '" alt=""><img class="tl" src="' + toolImg(t.id) + '" alt=""><small>' + short(t.id) + '</small></button>';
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
          if (st.hand) $('hand').innerHTML = '✋ 手上：<img src="' + toolImg(st.hand) + '" alt="">' + toolOf(st.hand).name;
        }
        function pos(id) { var p = SPOTS[id]; return 'left:' + p[0] + '%;top:' + p[1] + '%'; }
        function spot(id, cls, label, inner, css) {
          return '<button type="button" class="am-hot ' + cls + '" data-spot="' + id + '" style="' + pos(id) + (css || '') + '" aria-label="' + label + '">' + (inner || '') + '</button>';
        }
        function drawSpots() {
          var out = '', s = st.step;
          Object.keys(st.muds).forEach(function (k) {   // 泥點：擦掉以前一直看得到
            if (st.muds[k]) out += spot(k, 'mud', '泥點', '<img src="' + ART + 'maint_mud.webp" alt="">', ';--w:' + MUD[k][0] + '%;--r:' + MUD[k][1]);
          });
          if (st.scratch) out += spot('scratch', 'scratch', '小刮痕');
          else out += '<span class="am-tapeon" style="' + pos('scratch') + '"></span>';
          if (s === 1) out += spot('tire', 'ring', '輪胎');
          if (s === 2 && !st.niniAsk) out += spot('prop', 'ring', '螺旋槳');
          if (s === 3 && !st.fuelOk) out += spot('fuel', 'ring', '油量口');
          if (s === 4) {
            if (!st.ctrl.aileron) out += spot('aileron', 'ring', '機翼活動片');
            if (!st.ctrl.tail) out += spot('tail', 'ring', '尾翼活動片');
          }
          if (st.wrenchOnWing) out += spot('wrench', 'wr', '機翼上的扳手', '<img src="' + toolImg('wrench') + '" alt="">');
          $('spots').innerHTML = out;
          var g = $('gauge');
          g.hidden = !(s === 1 || st.gauge);
          g.querySelector('b').style.transform = 'rotate(' + needle(st.gauge ? st.gauge : st.air) + 'deg)';
          var d = $('dip');
          d.hidden = !(st.fuelOpen || st.dip);
          if (!d.hidden) d.innerHTML = '油尺拉出來了：油沾到哪一段？<i style="--oil:45%"><em>💧 油到這裡</em></i><small><span style="left:12%">太少</span><span style="left:42%">剛剛好</span><span style="left:72%">太多</span></small>';
        }
        function drawActs() {
          if (demo.on) return;
          var acts = '';
          if (st.step === 3 && st.fuelOpen && !st.fuelOk) acts = '<button type="button" class="btn" data-fuel="low">還不夠</button><button type="button" class="btn primary" data-fuel="ok">夠了 ✓</button>';
          $('acts').innerHTML = acts;
        }
        function draw() { drawList(); drawBoard(); drawSpots(); drawActs(); }
        var GUIDE = [
          '第 1 步｜機身：拿抹布把 3 個泥點擦掉，再用修補膠帶貼住小刮痕。',
          '第 2 步｜輪胎：拿打氣機，點輪胎打氣。看壓力表，指針到綠色就停。',
          '第 3 步｜螺旋槳：站在黃線外，拿手電筒照螺旋槳（不要用手摸）。',
          '第 4 步｜燃油、機油：拿油尺，點油量口，看看油夠不夠。',
          '第 5 步｜控制面：點機翼和尾翼的活動片，看看有沒有裂痕。',
          '第 6 步｜最終檢查'
        ];
        function guide() { tip(GUIDE[st.step]); }
        function needReturn(id) { st.need = id; tip('用完了！把' + toolOf(id).name + '放回它的影子上。'); draw(); }
        // ---------- 阿翔開場示範 ----------
        function dwait(ms) {
          return new Promise(function (r) {
            if (demo.skip) return r();
            var t = setTimeout(fin, ms); demo.wake = fin;
            function fin() { clearTimeout(t); demo.wake = null; r(); }
          });
        }
        function dnext(last) {
          return new Promise(function (r) {
            if (demo.skip) return r();
            $('acts').innerHTML = '<button type="button" class="btn primary" data-demo="next">' + (last ? '換我們做做看！' : '下一個 ▶') + '</button>';
            demo.wake = function () { demo.wake = null; $('acts').innerHTML = ''; r(); };
          });
        }
        function centerOf(node) { var r = node.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
        function spotXY(id) { var r = $('plane').getBoundingClientRect(), p = SPOTS[id]; return [r.left + r.width * p[0] / 100, r.top + r.height * p[1] / 100]; }
        function fly(img, from, to, ms) {
          var dx = to[0] - from[0], dy = to[1] - from[1];
          var a = img.animate ? img.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px)' }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }) : null;
          if (!a) img.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
          return dwait(ms);
        }
        function wiggle(img, to, kind) {
          if (!img.animate) return;
          var b = 'translate(' + to[0] + 'px,' + to[1] + 'px)';
          var k = kind === 'rub' ? [b, b + ' translate(-12px,4px) rotate(-8deg)', b + ' translate(12px,-4px) rotate(8deg)', b + ' translate(-12px,4px) rotate(-8deg)', b]
            : kind === 'turn' ? [b, b + ' rotate(-35deg)', b, b + ' rotate(-35deg)', b]
            : kind === 'dip' ? [b, b + ' translate(0,18px)', b + ' translate(0,18px)', b + ' translate(0,-14px)', b]
            : [b, b + ' scale(.85)', b, b + ' scale(.85)', b];
          img.animate(k.map(function (x) { return { transform: x }; }), { duration: 1200, easing: 'ease-in-out', fill: 'forwards' });
        }
        async function showTool(d, last) {
          var slot = el.querySelector('[data-slot="' + d.id + '"]'), from = centerOf(slot), at = spotXY(d.at);
          var img = document.createElement('img'); img.className = 'am-fly' + (d.act === 'light' ? ' light' : ''); img.src = toolImg(d.id); img.alt = '';
          img.style.left = (from[0] - 32) + 'px'; img.style.top = (from[1] - 32) + 'px'; el.appendChild(img);
          slot.querySelector('.tl').style.visibility = 'hidden';
          tip('阿翔教官：「' + d.text + '」');
          await fly(img, from, at, 700);
          var to = [at[0] - from[0], at[1] - from[1]];
          wiggle(img, to, d.act);
          if (d.act === 'gauge') { st.gauge = 0.01; drawSpots(); await dwait(300); st.gauge = 60; drawSpots(); }   // 指針從紅色轉到綠色
          if (d.act === 'dip') { st.dip = true; drawSpots(); }
          await dwait(1300);
          st.gauge = false; st.dip = false; drawSpots();
          if (img.animate) img.animate([{ transform: 'translate(' + to[0] + 'px,' + to[1] + 'px)' }, { transform: 'translate(0,0)' }], { duration: 600, easing: 'ease-in-out', fill: 'forwards' });
          await dwait(600);
          img.remove(); slot.querySelector('.tl').style.visibility = '';
          await dnext(last);
        }
        async function runDemo() {
          demo.on = true; $('skipdemo').hidden = false;
          for (var i = 0; i < DEMO.length && !demo.skip; i++) await showTool(DEMO[i], i === DEMO.length - 1);
          endDemo();
        }
        function endDemo() {
          demo.on = false; $('skipdemo').hidden = true; $('acts').innerHTML = '';
          el.querySelectorAll('.am-fly').forEach(function (n) { n.remove(); });
          st.gauge = false; st.dip = false; draw();
        }
        function skipDemo() { demo.skip = true; if (demo.wake) demo.wake(); }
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
        function bad(want, what) { return wrong(st.hand ? '拿錯工具囉！' + what + '要用' + toolOf(want).name + '。工具先放回影子板。' : '先從工具牆拿' + toolOf(want).name + '。'); }
        function use(id) {   // 點了飛機上的地方
          var s = st.step, hand = st.hand;
          if (s === 0 && /^mud/.test(id)) {
            if (hand !== 'rag') return bad('rag', '擦泥點');
            if (!st.muds[id]) return;
            st.muds[id] = 0; st.mud--; if (st.mud > 0) { tip('擦掉了！還有 ' + st.mud + ' 個泥點。'); draw(); return; }
            return needReturn('rag');
          }
          if (s === 0 && id === 'scratch') {
            if (st.mud > 0) return tip('先把泥點擦乾淨，再處理刮痕。');
            if (hand !== 'tape') return bad('tape', '貼刮痕');
            st.scratch = 0; tip('貼好了！之後再請維修人員檢查。'); return needReturn('tape');
          }
          if (s > 0 && (/^mud/.test(id) || id === 'scratch')) return;
          if (s === 1 && id === 'tire') {
            if (hand !== 'inflator') return bad('inflator', '打氣');
            st.air = st.air < 16 ? 16 : st.air < 30 ? 30 : 60; draw();   // 點 3 下：紅、紅、綠
            if (st.air >= 60) { tip('指針到綠色了，停！'); return needReturn('inflator'); }
            return tip('打氣中……再點一下！看壓力表，指針要到綠色。');
          }
          if (s === 2 && id === 'prop') {
            if (!hand) return tip('螺旋槳不要用手摸！站在黃線外，用手電筒照。', true);
            if (hand !== 'flashlight') return wrong('拿錯工具囉！看螺旋槳要用手電筒，站在黃線外照。');
            st.propOk = true; tip('🔦 照一照……螺旋槳沒有缺口、沒有裂痕！'); return needReturn('flashlight');
          }
          if (s === 3 && id === 'fuel') {
            if (st.fuelOpen) return;
            if (hand !== 'dipstick') return bad('dipstick', '看油量');
            st.fuelOpen = true; tip('油尺插進去、拉出來：油沾在哪一段？油夠不夠？'); draw(); return;
          }
          if (s === 4 && (id === 'aileron' || id === 'tail')) {
            if (hand) return wrong('看活動片不用工具，直接點就好。');
            st.ctrl[id] = 1; tip((id === 'aileron' ? '機翼' : '尾翼') + '的活動片：沒有裂痕 ✓'); draw();
            if (st.ctrl.aileron && st.ctrl.tail) niniWrench();
            return;
          }
          if (id === 'wrench' && st.wrenchOnWing) {
            if (hand) return tip('先把手上的' + toolOf(hand).name + '放回影子上。', true);
            st.wrenchOnWing = false; st.hand = 'wrench'; st.need = 'wrench'; tip('拿起扳手了！把它放回影子板上空的那一格。'); draw();
          }
        }
        async function niniWrench() {   // 尼尼把扳手放在機翼上就走了
          st.busy = true; st.board.wrench = 0;
          await talkSeq([L(NI_D, '我剛剛拿扳手看了一下機翼～'), L(NI_D, '我去喝水喔！')]);
          st.busy = false; st.wrenchOnWing = true; st.need = 'wrench';
          tip('咦？影子板上空了一格！工具跑去哪裡了？找到它，放回影子上。'); draw();
        }
        el.addEventListener('click', async function (e) {
          var t = e.target.closest('[data-a="exit"],[data-a="skipdemo"],[data-demo],[data-slot],[data-spot],[data-check],[data-fuel]');
          if (!t) return;
          if (t.matches('[data-a="exit"]')) { skipDemo(); el.remove(); resolve({ done: false }); return; }
          if (t.matches('[data-a="skipdemo"]')) { skipDemo(); return; }
          if (t.hasAttribute('data-demo')) { if (demo.wake) demo.wake(); return; }
          if (st.busy) return;
          if (t.hasAttribute('data-slot')) {
            var id = t.getAttribute('data-slot');
            if (st.hand === id) {   // 放回影子
              st.board[id] = 1; st.hand = null;
              if (st.need === id) {
                st.need = null;
                if (st.step === 0 && st.scratch) { tip('抹布歸位了！接著拿修補膠帶貼住小刮痕。'); draw(); return; }
                if (st.step === 4) { tip('扳手回家了！影子板滿滿的。'); draw(); await new Promise(function (r) { setTimeout(r, 500); }); next(); return; }
                draw(); next(); return;
              }
              tip('放回影子上了。'); draw(); return;
            }
            if (st.hand) { tip('這不是' + toolOf(st.hand).name + '的影子喔！找一樣形狀的影子。', true); return; }
            if (!st.board[id]) { tip(id === 'wrench' ? '扳手不在影子上……看看飛機上有沒有？' : '這裡空空的。'); return; }
            if (st.need) { tip('先把' + toolOf(st.need).name + '放回影子上，再拿別的工具。', true); return; }
            st.board[id] = 0; st.hand = id; tip('拿起' + toolOf(id).name + '了。'); draw(); return;
          }
          if (t.hasAttribute('data-spot')) { use(t.getAttribute('data-spot')); return; }
          if (t.hasAttribute('data-fuel')) {
            if (t.getAttribute('data-fuel') === 'low') { tip('看看油尺：油沾在綠色那一段，是剛剛好（夠了）喔！', true); return; }
            st.fuelOk = true; st.fuelOpen = false; tip('燃油、機油都夠了 ✓'); needReturn('dipstick'); return;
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
        talkSeq([L(NI, '阿翔教官，有人也想要學開飛機呢！'),   // 家長 12-18：第一次到飛行學院，尼尼先跟阿翔說
          L(AX, '咦？你不是之前搭過我專機的小冒險家嗎？'), L(AX, '我現在是飛行學院的教官。歡迎你們！'), L(AX, '開飛機之前，第一件事是檢查飛機。'),
          L(AX, '照著清單一步一步做，一步都不能跳過。'), L(AX, '工具牆上的每個工具，都有自己的影子。'), L(AX, '用完放回影子上，少了哪一個，一眼就看得出來！'),
          L(AX, '我先示範一次每樣工具怎麼用，看仔細喔！')
        ]).then(runDemo).then(function () {
          if (!el.isConnected) return;
          return talkSeq([L(AX, '好，換你們照著清單做做看！')]).then(function () { if (!el.isConnected) return; st.busy = false; guide(); });
        });
      });
    }

    // ---------------- 訓練二、三：3D 飛行 ----------------
    function loadFlight() {
      var base = document.baseURI;
      return Promise.all([import(new URL('js/flight/game.js', base).href), import(new URL('js/flight/flight.js', base).href)]);
    }
    var FOCUS_LINES = {
      birds: { say: '尼尼：哇，好多鳥！牠們要飛去哪裡？', fixed: ['我：尼尼，我們原本的任務是什麼？', '尼尼：穿過下一個圈圈！'] },   // 2026-12-08 家長：「我」說的話用孩子的頭像
      plane: { say: '尼尼：那架飛機好帥！', fixed: '尼尼：專心，專心！' },
      balloon: { say: '尼尼：熱氣球耶！好想坐坐看！', fixed: '尼尼：啊，又分心了！回到航線！' },
      rainbow: { say: '尼尼：這裡的彩虹好多，真是美呆了！', fixed: '尼尼：我發現自己分心了，回來！' }   // 2026-12-08 家長：小火車像在天上飛，改成在彩虹隧道中間看彩虹（不另外放東西）
    };
    var CHEER = ['阿翔：再試一次！每次都會比上一次更穩。', '尼尼：沒關係，我們從這個圈圈重新開始！', '阿翔：慢慢來，看著前面的圈圈。'];
    function introLines(kind, child) {   // 家長 12-10：台詞的「冒險者」改成孩子的名字
      return kind === 'focus'
        ? [L(AX, '今天由尼尼坐前座開飛機，' + (child ? child.name : '你') + '坐後座幫忙。'), L(AX, '如果尼尼分心、飛機偏掉了，就換你用搖桿把飛機修回航線！'), L(NI_N, '我……我會努力不分心的！')]
        : [L(AX, '最後一項：綜合飛行！'), L(AX, '從高原出發，穿過峽谷、瀑布，再飛過彩虹隧道。'), L(NI, '我們一起加油！')];
    }
    /** 飛一次：回傳 'completed'｜'exited'｜'nogl'（不支援 3D：直接演結尾） */
    var lastFly = null;
    async function fly(kind, child) {
      lastFly = null;
      var mods;
      try { mods = await loadFlight(); } catch (e) { await talkSeq(introLines(kind, child)); return 'nogl'; }   // 不支援 3D：開頭對話照樣講
      var game = mods[0], F = mods[1];
      var lesson = kind === 'focus'
        // 2026-12-08 家長：尼尼駕駛（自動），分心偏掉才換孩子用搖桿修回航線；偏太多阿翔遙控拉回
        ? { name: '訓練二：專注飛行', level: 'kid', assist: true, nini: true, distractions: F.FOCUS_EVENTS, lines: FOCUS_LINES,
          intro: '尼尼坐前座開飛機，你坐後座幫忙。尼尼分心時飛機會偏掉，這時換你用搖桿把飛機修回航線，再交還給尼尼！' }
        // 訓練三：訓練二的鳥群、飛機、熱氣球、小火車照樣出現（會動的風景，飛機不會偏）
        : { name: '訓練三：綜合飛行', level: 'kid', assist: true, cheer: CHEER, scenery: F.FOCUS_EVENTS,
          intro: '綜合飛行：從高原出發，穿過峽谷和瀑布，最後飛過彩虹隧道！阿翔教官會在旁邊遠端幫忙。' };
      // 2026-12-08 家長：開頭對話等 3D 飛行畫面出來再講（疊在飛行畫面上面）
      lesson.before = function () {
        var p = talkSeq(introLines(kind, child));
        var t = document.getElementById('water-talk'); if (t) t.style.zIndex = '9500';   // 飛行畫面是 9000
        return p;
      };
      lesson.cancelTalk = function () { var t = document.getElementById('water-talk'); if (t) t.remove(); };
      var res = await game.open({ lesson: lesson, kidImg: child && A.kidImg ? A.kidImg(child) : '', title: kind === 'focus' ? '🛩️ 訓練二：專注飛行' : '🛩️ 訓練三：綜合飛行', sound: A.soundOn ? A.soundOn() : false });
      lastFly = res;   // 2026-12-20 專注飛行成就要看這次的結果（won、rescued、assists、passed、gates）
      if (res.outcome === 'completed') return 'completed';
      if (res.outcome === 'error') { await talkSeq(introLines(kind, child)); return 'nogl'; }
      return 'exited';
    }
    async function focusFlight(child) {
      var r = await fly('focus', child);
      if (r === 'exited') return { done: false };
      if (r === 'nogl') toast('這支手機不支援 3D 畫面，直接看訓練結果～');
      // 2026-12-08 家長選 B：我和阿翔跟尼尼開玩笑，數一數她分心了幾次
      await talkSeq([L(me(child), '尼尼，你剛剛分心了 4 次耶！'), L(NI, '嘿嘿……因為天空上的東西都好好看嘛！'),
        L(AX, '好看的東西可以等降落後再慢慢看，開飛機的時候，眼睛要先看前面的圈圈！'), L(NI, '好！下次我要專心！'),
        L(AX, '分心不可怕。發現自己分心，再回到原本的任務，這就是專注的練習。'), L(NI, '發現分心……再回到原本的任務。我記住了！')]);
      return { done: true, nogl: r === 'nogl' };
    }
    async function finalFlight(child) {
      var r = await fly('final', child), res = r === 'completed' ? lastFly : null;
      if (r === 'exited') return { done: false };
      if (r === 'nogl') toast('這支手機不支援 3D 畫面，直接看訓練結果～');
      if (child.replay) await talkSeq([L(AX, '飛得很穩！' + (child.name || '') + '，今天的綜合飛行完成了！')]);   // 2026-12-20 家長：逐格重玩、小小飛行員打工不再演學員證典禮
      else await ceremony(child);
      return { done: true, nogl: r === 'nogl', flight: res };   // flight：飛行結果（專注飛行成就）
    }
    // ---------------- 飛行學員證典禮 ----------------
    function passCard(child) {
      style();
      return new Promise(function (resolve) {
        var d = new Date(), el = document.createElement('div');
        el.id = 'academy-pass'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '飛行學員證');
        var photo = child && A.kidImg ? A.kidImg(child) : '';
        el.innerHTML = '<div><div class="pass" style="--c:' + h(child && child.color || '#9bd5ff') + '"><h3>🪪 土島飛行學院｜學員證</h3><div class="row"><div class="ph" style="' + (photo ? 'background-image:url(' + h(photo) + ')' : '') + '">' + (photo ? '' : '<span style="font-size:52px;display:block;text-align:center;line-height:96px">🧑‍✈️</span>') +
          (child && child.badge ? '<b class="bd" data-a="badge">' + h(child.badge) + '</b>' : '') + '</div>' +   // 2026-12-08 家長：照片＝孩子選的角色、右下角放孩子選的代表圖示、底色用孩子選的顏色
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

    return { maintenance: maintenance, assets: assets, focusFlight: focusFlight, finalFlight: finalFlight, ceremony: ceremony, testMenu: testMenu, FOCUS_LINES: FOCUS_LINES };
  };
})();
