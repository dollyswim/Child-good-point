/* 親子集點 — 土島第 100 格：綠洲餐廳正式開幕（2026-12-15）
 * 分鏡：docs/earth/EARTH_FINALE_STORYBOARD.md（10 鏡、25 句台詞；J-1～J-6 美術在 images/earth/finale/，不放 SHELL）
 *   鏡 1 門口（J-1，招牌字程式疊）→ 鏡 2、3 開幕大餐（J-2）→ 鏡 4 火箭「轟——」（J-1 震動 → J-4）→ 鏡 5 伊格尼（J-4）
 *   → 鏡 6 點火星套餐（J-2）→ 鏡 7 大家笑成一團（J-5）→ 鏡 8 謝幕遊行（J-6，五島角色一組一組出現）→ 鏡 9 大合照「喀擦」→ 鏡 10 結束卡片
 * 家長 12-15：阿翔不說話；其他島角色不交代怎麼來、直接出現；海中生物在湖裡探頭（程式加水面蓋住下半身）。
 * 大合照每次由程式排（不存圖檔）；結束卡片放同一張合照的縮小版。
 * 2026-12-22 AI 短影片（docs/VIDEO_PLAN.md「第 100 格開幕：每一鏡怎麼演」第 3 版）：實際順序改成
 *   鏡 1 → F1 開幕片（火箭降落；不能播就照原本「轟——」＋震動，拿掉白光）→ 鏡 5 伊格尼（J-4）→ 鏡 6 火星套餐（改在戶外 J-4）
 *   → F2 笑成一團片＋旁白停在最後一格（不能播就在 J-4 上講）→ 鏡 2、3 進餐廳吃大餐（J-2）
 *   → F3 聚集片 → J-6＋陸龜奶奶那句（不能播就照原本的謝幕遊行）→ 鏡 9 大合照 → 鏡 10。
 *   每個孩子每支自動播 1 次（之後走靜態演出，到「冒險回憶」重看）；家長試玩每次都播；重玩略過對話（opt.skip）不播。
 * app.js 呼叫 CGPFinale(A) 時把共用工具傳進來。 */
(function () {
  'use strict';

  window.CGPFinale = function (A) {
    var h = A.h;
    var F = 'images/earth/finale/';
    var BG = { front: F + 'finale_front.webp', feast: F + 'finale_feast.webp', rocket: F + 'finale_rocket.webp', laugh: F + 'finale_laugh.webp', lake: F + 'finale_lake.webp',
      laughEnd: 'video/fn_laugh_v1_end.webp' };   // F2 最後一格（已裁成 4:3，和影片 cover 一樣），旁白顯示在上面
    var SIGN_NAME = '綠洲餐廳';
    /** 空白招牌在各張背景的位置（%）：[中心 x, 中心 y, 寬] */
    var SIGN = { front: [49.3, 33.6, 9.6], rocket: [37.2, 32.6, 9.6], lake: [30.1, 28.1, 5.4] };
    var IMG = {
      kidList: F + 'gear_kid_checklist.webp', dad: 'images/gold/technician2.webp', mom: 'images/gold/gear-house/mom.webp', axiang: 'images/gold/pilot2.webp',
      elf: 'images/wood/elf.webp', squirrel: 'images/earth/trip/squirrel_hazel.webp', bunny: 'images/wood/party/bunny_cut.webp', hedgehog: 'images/wood/party/hedgehog_cut.webp', owl: 'images/wood/party/owl_cut.webp',
      fisher: 'images/water/npc/fisherman.webp', beluga: 'images/water/npc/beluga.webp', lantern: 'images/water/npc/anglerfish.webp', shark: 'images/water/npc/shark_v2.webp',
      igni: 'images/fire/npc/igni_calm2.webp', lolo: 'images/fire/npc/lolo_happy.webp', otis: 'images/fire/npc/otis_smile.webp', mis: 'images/fire/npc/mis_happy.webp', dd: 'images/fire/npc/dongdong_nod.webp',
      nini: 'images/earth/npc/nini_happy.webp', xiaoli: 'images/earth/npc/xiaoli_smile.webp', xiaoliTalk: 'images/earth/npc/xiaoli_talk.webp', lemo: 'images/water/npc/monster_surprised.webp',
      tortoise: 'images/earth/market/guest_tortoise_thanks.webp', armadillo: 'images/earth/market/guest_armadillo_thanks.webp', marmot: 'images/earth/market/guest_marmot_thanks.webp', meerkat: 'images/earth/market/guest_meerkat_thanks.webp'
    };
    /**
     * 大合照（J-6 湖邊廣場）的排法：x＝中心（畫面寬 %）、y＝腳底（畫面高 %）、hh＝圖高（畫面高 %）、g＝哪一組出場（0 一開始就在）、from＝從哪邊進來、sea＝在湖裡。
     * 後排（高的）→ 中排（孩子在中間、稍大、有光圈）→ 前排（坐椅子的居民、小動物）；右邊是湖。
     */
    /**
     * 身高倍數（家長 12-15 身高比較圖第 2 版：一般人＝1；萊莫 1.5、咚咚 2；小動物約一半；全遊戲共用這張）。
     * 大合照：站在最前面（y＝100）時圖高＝PH × 倍數（畫面高 %），越遠越小；分鏡左右站圖＝SH × 倍數。
     */
    var HT = { dd: 2, lemo: 1.5, dad: 1, mom: 1, axiang: 0.82, otis: 0.68, fisher: 0.68, xiaoli: 0.68, elf: 0.68,
      mis: 0.8, igni: 0.8, me: 0.65, kidList: 0.63, nini: 0.63, lolo: 0.5, tortoise: 0.5, armadillo: 0.5, marmot: 0.5, meerkat: 0.45,
      squirrel: 0.4, bunny: 0.4, owl: 0.4, hedgehog: 0.35, beluga: 0.75, shark: 0.85, lantern: 0.5 };
    var PH = 40, SH = 62;
    /** 圖上下的空白（占圖高的比例 [上, 下]）：倍數是「看得到的身體」高度，留白另外補回去，腳底對齊 */
    var PAD = { dad: [0.008, 0.008], mom: [0.008, 0.008], bunny: [0.018, 0.018], hedgehog: [0.018, 0.021], owl: [0.105, 0.017], fisher: [0.028, 0.028],
      beluga: [0.177, 0.177], lantern: [0.037, 0.037], shark: [0.173, 0.173], igni: [0.025, 0.025], lolo: [0.041, 0.025], mis: [0.028, 0.025], dd: [0.116, 0.027],
      lemo: [0.028, 0.028], tortoise: [0.036, 0.019], armadillo: [0.092, 0.081], marmot: [0.078, 0.067], meerkat: [0.036, 0.019] };
    var PAD_BY_SRC = {};
    Object.keys(PAD).forEach(function (k) { if (IMG[k]) PAD_BY_SRC[IMG[k]] = PAD[k]; });
    /** 看得到的高度 hh（畫面高 %）→ [圖框高, 腳底往下補的量] */
    function boxH(src, hh) { var p = PAD_BY_SRC[src] || [0, 0], box = hh / (1 - p[0] - p[1]); return [box, box * p[1]]; }
    function stH(id) { return Math.round(SH * (HT[id] || 1)); }
    var CAST = [
      // 後排
      { id: 'lemo', name: '萊莫', x: 8, y: 63, g: 0 },
      { id: 'dd', name: '咚咚', x: 19, y: 62, g: 3, from: 'r' },
      { id: 'dad', name: '小齒爸爸', x: 28, y: 62, g: 4, from: 'l' },
      { id: 'mom', name: '小齒媽媽', x: 33.5, y: 62, g: 0 },
      { id: 'axiang', name: '阿翔', x: 39, y: 62, g: 4, from: 'l' },
      { id: 'otis', name: '奧提斯', x: 44.5, y: 62, g: 3, from: 'r' },
      { id: 'fisher', name: '漁夫爺爺', x: 51, y: 63, g: 2, from: 'r' },
      // 中排
      { id: 'lolo', name: '洛洛', x: 3.5, y: 80, g: 3, from: 'r' },
      { id: 'mis', name: '米斯', x: 10, y: 80, g: 3, from: 'r' },
      { id: 'igni', name: '伊格尼', x: 16.5, y: 81, g: 0 },
      { id: 'kidList', name: '小齒', x: 22.5, y: 80, g: 0 },
      { id: 'me', name: '', x: 30, y: 83, g: 0, me: true },
      { id: 'xiaoli', name: '小莉', x: 38.5, y: 80, g: 0 },
      { id: 'nini', name: '尼尼', x: 45, y: 80, g: 0 },
      { id: 'elf', name: '森林小精靈', x: 52, y: 72, g: 1, from: 'l', fly: true },
      // 前排
      { id: 'tortoise', name: '陸龜奶奶', x: 5, y: 99, g: 0 },
      { id: 'armadillo', name: '犰狳阿姨', x: 12.5, y: 99, g: 0 },
      { id: 'marmot', name: '土撥鼠爸爸', x: 20, y: 99, g: 0 },
      { id: 'meerkat', name: '狐獴小弟', x: 27.5, y: 99, g: 0 },
      { id: 'squirrel', name: '小松鼠', x: 34.5, y: 98, g: 1, from: 'l' },
      { id: 'bunny', name: '兔子', x: 40.5, y: 98, g: 1, from: 'l' },
      { id: 'hedgehog', name: '刺蝟', x: 45.5, y: 98, g: 1, from: 'l' },
      { id: 'owl', name: '貓頭鷹', x: 50.5, y: 97, g: 1, from: 'l' },
      // 湖裡（下半身在水面下）
      { id: 'beluga', name: '小白鯨', x: 67, y: 76, g: 2, sea: true },
      { id: 'shark', name: '大鯊魚', x: 87, y: 58, g: 2, sea: true },
      { id: 'lantern', name: '燈籠魚', x: 75, y: 97, g: 2, sea: true }
    ];

    function assets() {
      var o = [BG.front, BG.feast, BG.rocket, BG.lake];   // J-5 室內笑成一團不再出現在開幕演出（12-21 第 3 版）
      Object.keys(IMG).forEach(function (k) { o.push(IMG[k]); });
      return o;
    }
    function fast() { return window.__cgpFastEnding ? 0.08 : 1; }
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms * fast())); }); }
    function rm() { return !!A.reduceMotion; }
    /** 2026-12-22 AI 短影片：這個孩子這支要不要自動播（每支 1 次；家長試玩每次都播） */
    function canFilm(child, id) { return !!window.CGPVideo && window.CGPVideo.can() && (child.preview || !(A.videoSeen && A.videoSeen(child.id, id))); }
    /** 在 4:3 劇情框裡播一支（cover）：能播就播完（或略過），停在最後一格回傳控制器（呼叫的人換好背景再 close）；不能播回傳 null */
    async function film(V, child, id, cue) {
      if (!canFilm(child, id)) return null;
      var c = window.CGPVideo.open(id, { host: V.el.querySelector('.fn-clip') });
      if (!(await c.ready)) return null;
      if (!child.preview && A.markVideoSeen) A.markVideoSeen(child.id, id);
      V.el.setAttribute('data-video', id);
      if (cue) cue(c);
      await c.playTo(null);
      return c;
    }

    var styled = false;
    function style() {
      if (styled) return; styled = true;
      var s = document.createElement('style'); s.id = 'finale-style';
      s.textContent = [
        '#finale{position:fixed;inset:0;z-index:66;display:grid;justify-items:center;align-content:start;padding:calc(env(safe-area-inset-top) + 14px) 10px 0;background:#2e1f17;overflow:auto}',
        '#finale .fn-box{width:min(96vw,560px)}',
        '#finale .fn-scene{position:relative;width:100%;aspect-ratio:4/3;border-radius:16px;overflow:hidden;background:#d9a46b center/100% 100% no-repeat;box-shadow:0 8px 22px rgba(0,0,0,.45);container-type:inline-size}',
        '#finale .fn-fade{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}',
        '#finale.shake .fn-scene{animation:fnShake .5s ease-out 2}',
        '@keyframes fnShake{0%,100%{transform:none}20%{transform:translate(-6px,3px)}40%{transform:translate(5px,-4px)}60%{transform:translate(-4px,2px)}80%{transform:translate(3px,-2px)}}',
        '#finale .fn-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:40}',
        '#finale .fn-flash.on{animation:fnFlash .8s ease-out}',
        '@keyframes fnFlash{0%{opacity:0}12%{opacity:1}100%{opacity:0}}',
        '#finale .fn-dust{position:absolute;inset:0;pointer-events:none;z-index:30;background:radial-gradient(ellipse at 70% 85%,rgba(236,200,150,.95),rgba(236,200,150,.6) 35%,transparent 70%);opacity:0}',
        '#finale .fn-dust.on{animation:fnDust 1.6s ease-out}',
        '@keyframes fnDust{0%{opacity:0}25%{opacity:1}100%{opacity:0}}',
        // 招牌字：疊在空白木頭招牌上
        '.fn-sign{position:absolute;transform:translate(-50%,-50%);display:grid;place-items:center;aspect-ratio:3.2/1;font-weight:900;color:#5a2e12;white-space:nowrap;letter-spacing:.06em;text-shadow:0 1px 0 rgba(255,236,200,.7);pointer-events:none;z-index:2}',
        '.fn-sign.pop{animation:fnSign .9s ease-out}',
        '@keyframes fnSign{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}60%{opacity:1;transform:translate(-50%,-50%) scale(1.25);filter:drop-shadow(0 0 6px #ffe27a)}100%{transform:translate(-50%,-50%) scale(1)}}',
        // 鏡 2～6 左右站圖（腳底貼畫面下緣）
        '.fn-stand{position:absolute;bottom:0;transform:translateX(-50%);width:auto;filter:drop-shadow(0 6px 5px rgba(30,15,5,.4));pointer-events:none;z-index:5}',
        '.fn-stand.bump{animation:fnBump .35s ease-out}',
        '@keyframes fnBump{0%{transform:translateX(-50%) translateY(8%)}100%{transform:translateX(-50%)}}',
        // 大合照：.fn-p＝一個角色（腳底對齊 left/top），wave＝下半身在水裡
        '.fn-photo{position:absolute;inset:0;transition:opacity .45s}',
        '.fn-photo.bye{opacity:0}',
        '.fn-p{position:absolute;transform:translate(-50%,-100%);aspect-ratio:auto;pointer-events:none;transition:left .9s ease-out,opacity .6s ease-out}',
        '.fn-p img{display:block;height:100%;width:auto;filter:drop-shadow(0 4px 3px rgba(40,20,5,.35));pointer-events:none}',
        '.fn-p i{display:none}',
        '.fn-p.me img{filter:drop-shadow(0 0 5px #fff4b0) drop-shadow(0 0 10px #ffd54a) drop-shadow(0 4px 3px rgba(40,20,5,.35))}',
        '.fn-p.fly img{animation:fnFloat 2.4s ease-in-out infinite}',
        '@keyframes fnFloat{0%,100%{translate:0 0}50%{translate:0 -6%}}',
        '.fn-p.wave{overflow:hidden}',
        '.fn-p.wave img{transform:translateY(30%);-webkit-mask-image:linear-gradient(to bottom,#000 60%,transparent 70%);mask-image:linear-gradient(to bottom,#000 60%,transparent 70%);animation:fnBob 2.6s ease-in-out infinite}',
        '.fn-p.wave i{display:block;position:absolute;left:8%;right:8%;bottom:1%;height:8%;border-radius:50%;border:2px solid rgba(255,255,255,.85);border-top-color:transparent;animation:fnRip 2.6s ease-in-out infinite}',
        '@keyframes fnBob{0%,100%{translate:0 0}50%{translate:0 -3%}}',
        '@keyframes fnRip{0%,100%{transform:scaleX(1)}50%{transform:scaleX(1.12)}}',
        '.fn-p.out{opacity:0}',
        '.fn-p.out.from-l{left:-15%!important}',
        '.fn-p.out.from-r{left:115%!important}',
        '.fn-p.from-sea{transition:opacity .9s ease-out}',
        '.fn-p.out.from-sea img{transform:translateY(80%)}',
        '.fn-p.from-sea img{transition:transform 1s ease-out}',
        // 孩子排位置：角色列、下方按鈕、拖曳中的角色、波浪小卡
        '#finale.arranging{overflow:auto}',
        '#finale .fn-photo.arr .fn-p{pointer-events:auto;touch-action:none;cursor:grab}',
        '#finale .fn-photo.arr .fn-p img{pointer-events:auto}',
        '#finale .fn-photo.arr .fn-p.lift{opacity:.3}',
        '.fn-bar{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
        '.fn-bar .fn-tip{grid-column:1/-1;margin:0;color:#fff7e6;font-size:14px;text-align:center}',
        '.fn-bar .btn[hidden]{display:none}',
        '.fn-bar .btn:only-of-type,.fn-bar [data-a=auto][hidden]+[data-a=shoot]{grid-column:1/-1}',
        '.fn-tray{display:grid;grid-template-columns:repeat(auto-fill,minmax(50px,1fr));gap:5px;margin-top:8px;padding:6px;border-radius:14px;background:rgba(255,248,232,.12);max-height:44vh;overflow:auto;overscroll-behavior:contain}',
        '.fn-tray[hidden]{display:none}',
        '.fn-chip{display:grid;justify-items:center;gap:2px;padding:4px 2px;border:0;border-radius:12px;background:#fff8ea;touch-action:none;cursor:grab}',
        '.fn-chip[hidden]{display:none}',
        '.fn-chip img{height:38px;width:100%;object-fit:contain;pointer-events:none}',
        '.fn-chip small{font-size:10px;line-height:1.15;color:#6a4a2a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}',
        '.fn-ghost{position:fixed;z-index:1500;transform:translate(-50%,-100%);pointer-events:none}',
        '.fn-ghost img{height:100%;width:auto;filter:drop-shadow(0 8px 6px rgba(0,0,0,.45))}',
        '.fn-ghost.lake img{filter:drop-shadow(0 0 6px #7fd4ff) drop-shadow(0 8px 6px rgba(0,0,0,.45))}',
        '.fn-ask{position:fixed;inset:0;z-index:1450;display:grid;place-items:center;background:rgba(20,30,40,.55)}',
        '.fn-askbox{width:min(88vw,360px);padding:14px;border-radius:18px;background:#fffdf6;text-align:center;box-shadow:0 10px 26px rgba(0,0,0,.4)}',
        '.fn-askbox b{display:block;margin-bottom:10px;color:#3f5a7a;font-size:17px}',
        '.fn-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
        '.fn-two button{display:grid;gap:4px;padding:6px;border:3px solid #d8e6ef;border-radius:14px;background:#fff}',
        '.fn-two button.on{border-color:#ffb347}',
        '.fn-two small{font-size:14px;font-weight:700;color:#3f5a7a}',
        '.fn-pv{position:relative;display:block;aspect-ratio:1;border-radius:10px;overflow:hidden;background:linear-gradient(#fbe3c4 0 55%,#5aa6d6 55% 100%)}',
        '.fn-pv .fn-p{transition:none}',
        '.fn-splash{position:absolute;pointer-events:none;z-index:20;width:9%;transform:translate(-50%,-100%)}',
        '.fn-splash b{position:absolute;bottom:0;width:22%;height:100%;border-radius:50% 50% 40% 40%;background:linear-gradient(#e8fbff,#9ad8f5);opacity:.95;animation:fnSplash 1.3s ease-out forwards}',
        '@keyframes fnSplash{0%{transform:scaleY(0);transform-origin:bottom}35%{transform:scaleY(1)}100%{transform:scaleY(1) translateY(-20%);opacity:0}}',
        '.fn-count{position:absolute;inset:0;display:grid;place-items:center;font-size:22cqw;font-weight:900;color:#fff;text-shadow:0 4px 14px rgba(0,0,0,.55);pointer-events:none;z-index:35}',
        '.fn-count.go{animation:fnCount .9s ease-out}',
        '@keyframes fnCount{0%{transform:scale(1.6);opacity:0}30%{transform:scale(1);opacity:1}100%{opacity:.2}}',
        // 拍好的照片：白框、微微傾斜、下面寫紀念文字
        '#finale.framed .fn-scene{border-radius:4px;border:3.5cqw solid #fffdf6;border-bottom-width:11cqw;transform:rotate(-2deg) scale(.94);transition:transform .7s ease-out,border-width .4s;box-shadow:0 14px 30px rgba(0,0,0,.55)}',
        '.fn-cap{position:absolute;left:0;right:0;bottom:-10cqw;height:10cqw;display:grid;place-items:center;font-size:4.4cqw;font-weight:800;color:#6a4a2a;z-index:45}',
        '#finale .fn-cap{display:none}',
        '#finale.framed .fn-cap{display:grid}',
        '#finale.framed .fn-scene{overflow:visible}',
        '#finale.framed .fn-clip{position:absolute;inset:0;overflow:hidden}',
        '.fn-clip{position:absolute;inset:0;overflow:hidden;border-radius:inherit}',
        '#finale .fn-skip{position:fixed;right:10px;top:calc(env(safe-area-inset-top) + 8px);z-index:1400;font-size:13px;padding:6px 10px;border-radius:999px;border:0;background:rgba(255,255,255,.85);color:#5a3a20}',
        // 結束卡片上的大合照縮圖
        '.fn-thumb{position:relative;width:100%;aspect-ratio:4/3;margin:4px auto 10px;border:6px solid #fffdf6;border-bottom-width:22px;border-radius:4px;box-shadow:0 6px 14px rgba(0,0,0,.25);transform:rotate(-1.5deg);background:center/100% 100% no-repeat;container-type:inline-size;overflow:hidden}',
        '.fn-thumb .fn-p{transition:none}',
        '.fn-end .we-card{max-height:calc(100vh - 40px);overflow:auto}',
        '@media (prefers-reduced-motion: reduce){#finale.shake .fn-scene,.fn-sign.pop,.fn-stand.bump,.fn-p.fly img,.fn-p.wave img,.fn-p.wave i,.fn-count.go,.fn-splash b{animation:none}.fn-p,.fn-p img{transition:none}}'
      ].join('\n');
      document.head.appendChild(s);
    }

    /** 舞台：一張 4:3 場景（背景可淡入換圖）＋左右站圖；對話框用共用的 talkSeq（在畫面下方） */
    function stage(child) {
      style();
      var el = document.createElement('div');
      el.id = 'finale'; el.setAttribute('aria-label', '綠洲餐廳正式開幕'); el.setAttribute('data-testid', 'finale');
      el.innerHTML = '<div class="fn-box"><div class="fn-scene" id="fn-scene"><div class="fn-clip"><img class="fn-fade" id="fn-fade" alt="" draggable="false">' +
        '<div class="fn-layer" id="fn-layer"></div><i class="fn-dust" id="fn-dust"></i><i class="fn-flash" id="fn-flash"></i></div>' +
        '<div class="fn-cap" id="fn-cap"></div></div></div>';
      document.body.appendChild(el);
      var scene = el.querySelector('#fn-scene'), fade = el.querySelector('#fn-fade'), layer = el.querySelector('#fn-layer');
      var V = {
        el: el, scene: scene, layer: layer, bgKey: '',
        bg: function (key, ms) {
          V.bgKey = key; el.setAttribute('data-bg', key);
          var src = BG[key];
          if (!ms || rm()) { scene.style.backgroundImage = 'url(' + src + ')'; return Promise.resolve(); }
          ms = Math.max(30, ms * fast());
          return new Promise(function (res) {
            fade.style.transition = 'none'; fade.style.opacity = '0'; fade.src = src; void fade.offsetWidth;
            fade.style.transition = 'opacity ' + ms + 'ms ease-in-out'; fade.style.opacity = '1';
            setTimeout(function () { scene.style.backgroundImage = 'url(' + src + ')'; fade.style.transition = 'none'; fade.style.opacity = '0'; res(); }, ms + 30);
          });
        },
        clear: function () { layer.innerHTML = ''; },
        sign: function (pop) {
          var S = SIGN[V.bgKey]; if (!S) return;
          var d = document.createElement('b'); d.className = 'fn-sign' + (pop ? ' pop' : ''); d.setAttribute('data-testid', 'fn-sign');
          d.style.cssText = 'left:' + S[0] + '%;top:' + S[1] + '%;width:' + S[2] + '%;font-size:' + (S[2] * 0.2).toFixed(2) + 'cqw';
          d.textContent = SIGN_NAME;
          layer.appendChild(d);
        },
        /** 左右站圖：pos＝'l'／'r'；hh＝圖高（畫面高 %）；x＝中心（畫面寬 %） */
        stand: function (pos, src, hh, x) {
          var im = layer.querySelector('.fn-stand.' + pos);
          if (!src) { if (im) im.remove(); return; }
          if (!im) { im = document.createElement('img'); im.className = 'fn-stand ' + pos; im.alt = ''; im.draggable = false; layer.appendChild(im); }
          if (im.getAttribute('src') !== src) { im.src = src; im.classList.remove('bump'); void im.offsetWidth; im.classList.add('bump'); }
          var bx = boxH(src, hh);
          im.style.height = bx[0].toFixed(2) + '%'; im.style.bottom = (-bx[1]).toFixed(2) + '%'; im.style.left = (x != null ? x : pos === 'l' ? 20 : 80) + '%';
        },
        shake: function () { if (rm()) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
        flash: function () { var f = el.querySelector('#fn-flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
        dust: function () { var f = el.querySelector('#fn-dust'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
        close: function () { el.remove(); }
      };
      return V;
    }

    /* ---------- 大合照：孩子自己排（家長 12-15） ----------
     * 遊行後大家先排在畫面下方的「角色列」，孩子一個一個拖到廣場上（「🪄 幫我排好」把還沒排的放到預設位置）。
     * 遠近：腳越上面（越遠）越小；誰疊在前面：腳越下面（越近）越前面，一樣高時後放的在前面。
     * 放進湖裡就跳小卡問要不要加波浪（附預覽：下半身藏進水裡＋水波紋）；點湖裡的角色可以再換。
     * 排好的位置存進 earth.photo（{代號: [x×10, y×10, 波浪 0／1]}），結束卡片和重玩都用孩子排的版本。 */
    var Y_MIN = 40, Y_MAX = 100;
    function scaleAt(y) { return 0.55 + 0.45 * (Math.max(Y_MIN, Math.min(Y_MAX, y)) - Y_MIN) / (Y_MAX - Y_MIN); }
    CAST.forEach(function (c) { c.base = PH * (HT[c.id] || 1); c.hh = c.base * scaleAt(c.y); });   // base＝站在最前面（y＝100）時的圖高
    /** J-6 的湖（40×30 格，一列 10 個十六進位字；1＝水）：用來判斷腳踩在水裡 */
    var LAKE = ['0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000000000', '0000300000', '0000000000', '000001ffc0', '000003ff00', '000000fe00', '0000001fc0', '0000000ff8', '00000007ff', '0000000fff', '0000001fff', '0000007fff', '000001ffff', '000003ffff', '000003ffff', '000003ffff', '000001ffff', '000000ffff', '0000007fff', '0000001fff'];
    function inLake(x, y) {
      var row = LAKE[Math.min(29, Math.max(0, Math.floor(y / 100 * 30 - 0.01)))], col = Math.min(39, Math.max(0, Math.floor(x / 100 * 40)));
      return ((parseInt(row.charAt(col >> 2), 16) >> (3 - (col & 3))) & 1) === 1;
    }
    function castOf(id) { for (var i = 0; i < CAST.length; i++) if (CAST[i].id === id) return CAST[i]; return null; }
    function srcOf(c, child) { return c.me ? A.kidImg(child) : IMG[c.id]; }
    /** 預設排法（「幫我排好」、存檔壞掉時）：{代號: [x, y, 波浪]} */
    function defaultSpot(c) { return [c.x, c.y, c.sea ? 1 : 0]; }
    /** 存檔 → 排法（只認得名單上的角色） */
    function fromSave(sv) {
      var o = {};
      if (!sv || typeof sv !== 'object') return o;
      CAST.forEach(function (c) { var v = sv[c.id]; if (Array.isArray(v) && v.length >= 2) o[c.id] = [Math.max(0, Math.min(100, v[0] / 10)), Math.max(Y_MIN, Math.min(Y_MAX, v[1] / 10)), v[2] ? 1 : 0]; });
      return o;
    }
    function toSave(lay) {
      var o = {};
      Object.keys(lay).forEach(function (k) { var v = lay[k]; o[k] = [Math.round(v[0] * 10), Math.round(v[1] * 10), v[2] ? 1 : 0]; });
      return o;
    }
    /** 一個角色（腳底在 x、y）；wave＝下半身在水裡 */
    function charEl(c, child, v, seq) {
      var d = document.createElement('div');
      d.className = 'fn-p' + (v[2] ? ' wave' : '') + (c.me ? ' me' : '') + (c.fly && !v[2] ? ' fly' : '');
      d.setAttribute('data-c', c.id); d.setAttribute('data-testid', 'fn-p-' + c.id);
      place(d, c, v, seq);
      d.innerHTML = '<img src="' + srcOf(c, child) + '" alt="' + h(c.me ? child.name || '' : c.name) + '" draggable="false"><i></i>';
      return d;
    }
    function place(d, c, v, seq) {
      var bx = boxH(IMG[c.id], c.base * scaleAt(v[1]));
      d.style.left = v[0] + '%'; d.style.top = (v[1] + bx[1]).toFixed(2) + '%'; d.style.height = bx[0].toFixed(2) + '%';
      d.style.zIndex = 10 + Math.round(v[1] * 10) * 2 + (seq || 0) % 2;   // 腳越下面越前面
      d.classList.toggle('wave', !!v[2]);
    }
    /** 把排好的合照畫進 box（舞台、結束卡片縮圖）；lay 沒有的角色不畫 */
    function photo(box, child, lay) {
      var wrap = document.createElement('div'); wrap.className = 'fn-photo'; wrap.setAttribute('data-testid', 'fn-photo');
      var ids = Object.keys(lay);
      ids.forEach(function (id, k) { var c = castOf(id); if (c) wrap.appendChild(charEl(c, child, lay[id], k)); });
      box.appendChild(wrap);
      return wrap;
    }
    function defaultLayout(upTo) {
      var o = {};
      CAST.forEach(function (c) { if (c.g <= upTo) o[c.id] = defaultSpot(c); });
      return o;
    }
    function splash(V, id) {
      var c = castOf(id), d = document.createElement('div'); d.className = 'fn-splash';
      d.style.cssText = 'left:' + (c.x + 3) + '%;top:' + (c.y - c.hh * 0.55) + '%;height:' + (c.hh * 0.7) + '%';
      d.innerHTML = '<b style="left:39%"></b><b style="left:15%;height:70%;animation-delay:.08s"></b><b style="left:63%;height:75%;animation-delay:.12s"></b>';
      V.layer.appendChild(d);
      setTimeout(function () { d.remove(); }, 1500);
    }
    /** 湖裡要不要加波浪：兩張預覽（同一個角色，不加／加），點一張就好 */
    function askWave(V, c, child, now) {
      return new Promise(function (res) {
        var m = document.createElement('div'); m.className = 'fn-ask'; m.setAttribute('data-testid', 'fn-wave-ask');
        var pv = function (w) { return '<span class="fn-pv"><span class="fn-p' + (w ? ' wave' : '') + '" style="left:50%;top:' + (w ? 86 : 92) + '%;height:' + (w ? 92 : 84) + '%"><img src="' + srcOf(c, child) + '" alt="" draggable="false"><i></i></span></span>'; };
        m.innerHTML = '<div class="fn-askbox"><b>' + h(c.me ? child.name : c.name) + '在水裡耶！要加波浪嗎？</b><div class="fn-two">' +
          '<button type="button" data-w="0" data-testid="fn-wave-0"' + (now === 0 ? ' class="on"' : '') + '>' + pv(0) + '<small>不加波浪</small></button>' +
          '<button type="button" data-w="1" data-testid="fn-wave-1"' + (now === 1 ? ' class="on"' : '') + '>' + pv(1) + '<small>🌊 加波浪</small></button></div></div>';
        V.el.appendChild(m);
        m.addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (!b) return; m.remove(); res(Number(b.getAttribute('data-w'))); });
      });
    }
    /**
     * 孩子排位置。start＝一開始已經在廣場上的（重玩時是上次排的）；按「📸 拍照」回傳排法。
     */
    function arrange(V, child, start) {
      return new Promise(function (done) {
        var lay = {}, seq = {}, n = 0, wrap = document.createElement('div');
        wrap.className = 'fn-photo arr'; V.layer.appendChild(wrap);
        var tray = document.createElement('div'); tray.className = 'fn-tray'; tray.setAttribute('data-testid', 'fn-tray');
        var bar = document.createElement('div'); bar.className = 'fn-bar';
        bar.innerHTML = '<p class="fn-tip" data-testid="fn-tip">把大家拖到廣場上！越下面站越前面、看起來越大。</p>' +
          '<button type="button" class="btn" data-a="auto" data-testid="fn-auto">🪄 幫我排好</button><button type="button" class="btn primary" data-a="shoot" data-testid="fn-shoot" disabled>📸 拍照</button>';
        V.el.querySelector('.fn-box').appendChild(bar); V.el.querySelector('.fn-box').appendChild(tray);
        V.el.classList.add('arranging');
        var tip = bar.querySelector('.fn-tip'), shootBtn = bar.querySelector('[data-a=shoot]');
        CAST.forEach(function (c) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'fn-chip'; b.setAttribute('data-c', c.id); b.setAttribute('data-testid', 'fn-chip-' + c.id);
          b.innerHTML = '<img src="' + srcOf(c, child) + '" alt="" draggable="false"><small>' + h(c.me ? child.name : c.name) + '</small>';
          tray.appendChild(b);
        });
        function put(id, v) {
          var c = castOf(id); lay[id] = v; seq[id] = ++n;
          var el = wrap.querySelector('[data-c="' + id + '"]');
          if (!el) { el = charEl(c, child, v, n); wrap.appendChild(el); } else place(el, c, v, n);
          el.classList.toggle('fly', !!c.fly && !v[2]);
          var chip = tray.querySelector('[data-c="' + id + '"]'); if (chip) chip.hidden = true;
          refresh();
        }
        function unput(id) {
          delete lay[id];
          var el = wrap.querySelector('[data-c="' + id + '"]'); if (el) el.remove();
          var chip = tray.querySelector('[data-c="' + id + '"]'); if (chip) chip.hidden = false;
          refresh();
        }
        function refresh() {
          var left = CAST.length - Object.keys(lay).length;
          shootBtn.disabled = left > 0;
          bar.querySelector('[data-a=auto]').hidden = left === 0;
          tray.hidden = left === 0;
          tip.textContent = left ? '還有 ' + left + ' 位朋友等你排！越下面站越前面、看起來越大。' : '大家都排好了！可以再拖動調整，排好就按「📸 拍照」。';
        }
        Object.keys(start || {}).forEach(function (id) { if (castOf(id)) put(id, start[id]); });
        refresh();
        // 拖曳：從角色列拿，或拿廣場上的角色換位置；放開在廣場外＝放回角色列
        var drag = null;
        function sceneXY(e) {
          var r = V.scene.getBoundingClientRect();
          return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100, r: r };
        }
        function down(e) {
          if (drag || V.el.querySelector('.fn-ask')) return;
          var chip = e.target.closest('.fn-chip'), pl = e.target.closest('.fn-photo.arr .fn-p');
          var id = chip ? chip.getAttribute('data-c') : pl ? pl.getAttribute('data-c') : null;
          if (!id) return;
          e.preventDefault();
          var c = castOf(id), g = document.createElement('div');
          g.className = 'fn-ghost'; g.innerHTML = '<img src="' + srcOf(c, child) + '" alt="" draggable="false">';
          document.body.appendChild(g);
          drag = { id: id, c: c, g: g, from: pl ? 'scene' : 'tray', el: pl, x0: e.clientX, y0: e.clientY, moved: false };
          if (pl) pl.classList.add('lift');
          move(e);
        }
        function move(e) {
          if (!drag) return;
          if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 6) drag.moved = true;
          var p = sceneXY(e), inside = p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100;
          // 手指拿在角色腰部：腳底在手指下面一點
          var hh = (drag.c.base * scaleAt(p.y + 8)) / 100 * p.r.height;
          drag.g.style.height = (inside ? hh : 70) + 'px';
          drag.g.style.left = e.clientX + 'px'; drag.g.style.top = (e.clientY + (inside ? hh * 0.4 : 30)) + 'px';
          drag.g.classList.toggle('lake', inside && inLake(p.x, Math.max(Y_MIN, p.y + hh * 0.4 / p.r.height * 100)));
        }
        async function up(e) {
          if (!drag) return;
          var d = drag; drag = null; d.g.remove(); if (d.el) d.el.classList.remove('lift');
          var p = sceneXY(e), inside = p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100;
          if (!d.moved && d.from === 'scene') {   // 點一下：湖裡的角色可以再換波浪
            var v0 = lay[d.id];
            if (v0 && inLake(v0[0], v0[1])) { v0[2] = await askWave(V, d.c, child, v0[2]); put(d.id, v0); }
            return;
          }
          if (!inside) { if (d.from === 'scene') unput(d.id); return; }
          var hh = (d.c.base * scaleAt(p.y + 8)) / 100 * p.r.height;
          var x = Math.max(2, Math.min(98, p.x)), y = Math.max(Y_MIN, Math.min(Y_MAX, p.y + hh * 0.4 / p.r.height * 100));
          var old = lay[d.id], wet = inLake(x, y), w = 0;
          if (wet) w = old && inLake(old[0], old[1]) ? old[2] : await askWave(V, d.c, child, -1);
          put(d.id, [x, y, w]);
        }
        V.el.addEventListener('pointerdown', down);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
        bar.addEventListener('click', function (e) {
          var a = e.target.closest('[data-a]'); if (!a) return;
          if (a.getAttribute('data-a') === 'auto') { CAST.forEach(function (c) { if (!lay[c.id]) put(c.id, defaultSpot(c)); }); return; }
          if (shootBtn.disabled) return;
          V.el.removeEventListener('pointerdown', down);
          window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          bar.remove(); tray.remove(); V.el.classList.remove('arranging'); wrap.classList.remove('arr');
          var out = {};
          CAST.forEach(function (c) { if (lay[c.id]) out[c.id] = lay[c.id]; });
          Object.keys(seq).sort(function (a2, b2) { return seq[a2] - seq[b2]; });
          done(out);
        });
      });
    }

    function line(who, img, text, extra) { return Object.assign({ who: who, img: img, text: text }, extra || {}); }
    function narr(text) { return { who: '', img: '', text: text }; }

    /**
     * 演出正式開幕。opt.skip＝重玩時略過對話（直接排大合照）；opt.saved＝上次排的位置（存檔格式）。
     * @returns {Promise<Object>} 這次排好的位置（存檔格式 {代號: [x×10, y×10, 波浪]}）
     */
    async function play(child, opt) {
      opt = opt || {};
      var talk = A.talkSeq, me = function (t) { return { who: child.name, img: A.kidImg(child), me: true, text: t }; };
      // 2026-12-22 載入畫面：開頭的圖＋第一支影片 fn_open 一起等（影片原本 1.5 秒的備案保留）
      if (A.loadWait) await A.loadWait(assets(), { child: child, island: 'earth', videos: canFilm(child, 'fn_open') ? ['fn_open'] : [] });
      var V = stage(child);
      try {
        if (!opt.skip) {
          // 鏡 1：開幕當天的門口
          await V.bg('front');
          await sleep(500);
          V.sign(true);
          await talk([narr('（今天是綠洲餐廳正式開幕的日子！門口掛上了彩旗和小燈泡）'), narr('（陸龜奶奶、犰狳阿姨、土撥鼠爸爸、狐獴小弟……大家都來了！）')]);
          // F1 開幕片：門口開幕 → 火箭降落 → 伊格尼走出來（原本鏡 4 的旁白第 10 句由影片演出）
          V.clear();
          var f1 = await film(V, child, 'fn_open', function (c) { c.at(8.2, boom); });   // 8.2 秒火箭觸地：合成「轟隆」＋輕微震動
          if (f1) { await V.bg('rocket'); V.sign(); f1.close(); await sleep(300); }
          else {   // 備案：J-1 震動 → J-4（12-21 拿掉白光一閃）
            V.sign();
            await sleep(300);
            V.shake();
            await talk([narr('（天上傳來「轟——」的聲音，一枝火箭穩穩降落在餐廳旁邊）')]);
            V.shake(); V.dust(); boom();
            await sleep(350);
            V.clear(); await V.bg('rocket'); V.sign();
            await sleep(900);
          }
          // 鏡 5：伊格尼
          var L = function (src, hh, x) { V.stand('l', src, hh, x); }, R = function (src, hh, x) { V.stand('r', src, hh, x); };
          L(IMG.igni, stH('igni'), 22);
          await talk([line('伊格尼', IMG.igni, '各位！我的火箭導航系統終於改良完成啦！這次準確降落在……土島餐廳門口！完全照計畫！')]);
          R(A.kidImg(child), stH('me'), 52);
          await talk([me('伊格尼，你說到做到，真的來了！')]);
          // 鏡 6：點火星套餐（12-21 第 3 版：改在戶外火箭旁邊說）
          V.clear(); V.sign();
          L(IMG.igni, stH('igni'), 18); R(IMG.xiaoli, stH('xiaoli'), 84);
          await talk([line('小莉', IMG.xiaoliTalk, '歡迎光臨！要不要先吃點東西？'), line('伊格尼', IMG.igni, '那我要一份火星套餐！')]);
          // F2 笑成一團片（戶外）→ 停在最後一格講旁白；不能播就在 J-4 上講
          V.clear();
          var endPic = A.preloadImages && canFilm(child, 'fn_laugh') ? A.preloadImages([BG.laughEnd], 3000) : null;
          var f2 = await film(V, child, 'fn_laugh');
          if (f2) { if (endPic) await endPic; await V.bg('laughEnd'); f2.close(); }
          else V.sign();
          await talk([narr('（大家開心地笑了起來）')]);
          // 鏡 2、3：大家進餐廳，邊吃開幕大餐邊聊
          // 鏡 2：開幕大餐
          V.clear(); await V.bg('feast', 700);
          R(IMG.xiaoli, stH('xiaoli'), 84);
          await talk([
            line('尼尼', IMG.nini, '以前我總是擔心自己沒辦法學會開飛機，現在我知道，只要願意一直練習，就會慢慢進步！', { onShow: function () { L(IMG.nini, stH('nini'), 17); } }),
            line('萊莫', IMG.lemo, '我還是會忘東忘西，不過現在我知道可以用很多方法幫助自己！', { onShow: function () { L(IMG.lemo, stH('lemo'), 20); } }),
            line('小莉', IMG.xiaoliTalk, '一開始我以為開餐廳好困難，但是只要將工作分成一個個小任務，就能慢慢完成！', { onShow: function () { L(null); } })
          ]);
          // 鏡 3：小齒一家
          L(IMG.kidList, stH('kidList'), 18); R(IMG.mom, stH('mom'), 82);
          await talk([
            line('小齒', IMG.kidList, child.name + '！你看！這是我自己做的早上清單！'),
            line('小齒媽媽', IMG.mom, '小齒最近進步好多，早上已經會自己檢查書包了！'),
            line('小齒', IMG.kidList, '我現在也是會照顧自己的冒險家了！')
          ]);
        }
        // 鏡 8：F3 聚集片（五島居民聚到湖邊廣場）→ J-6 大家都在；不能播就照原本的謝幕遊行
        V.clear();
        var f3 = opt.skip ? null : await film(V, child, 'fn_gather');
        await V.bg('lake', opt.skip || f3 ? 0 : 800); V.sign();
        var saved = fromSave(opt.saved), lay;
        if (f3) {
          var wrapAll = photo(V.layer, child, defaultLayout(9));
          f3.close();
          await sleep(400);
          await talk([line('陸龜奶奶', IMG.tortoise, '五座島的朋友都到齊了！來，大家一起拍張照吧！')]);
          await talk([narr('（' + child.name + '，請你當攝影師！把大家一個一個拖到廣場上排好，排好按「📸 拍照」）')]);
          wrapAll.classList.add('bye'); await sleep(500); wrapAll.remove();
        } else if (!opt.skip) {
          // 謝幕遊行（湖邊派對廣場）：土島的大家、伊格尼、小齒和媽媽、孩子已經在；其他島一組一組出現（不交代怎麼來）
          var wrap = photo(V.layer, child, defaultLayout(0));
          var enterG = function (g) {
            CAST.forEach(function (c, k) {
              if (c.g !== g) return;
              var el = charEl(c, child, defaultSpot(c), k);
              el.classList.add('out', c.sea ? 'from-sea' : 'from-' + (c.from || 'r'));
              wrap.appendChild(el); void el.offsetWidth; el.classList.remove('out');
            });
          };
          await talk([narr('（這時候，門外傳來好多熟悉的聲音……）')]);
          enterG(1); await sleep(900);
          await talk([line('森林小精靈', IMG.elf, child.name + '，森林的朋友們都來幫你慶祝了！'), line('小松鼠', IMG.squirrel, '我帶了剛摘的榛果當賀禮！')]);
          enterG(2); await sleep(1000);
          await talk([line('漁夫爺爺', IMG.fisher, '哈哈，這座湖的水真清涼，老朋友們都跟來啦！'),
            line('小白鯨', IMG.beluga, '噗——！（噴出一道水花）', { onShow: function () { splash(V, 'beluga'); } })]);
          enterG(3); await sleep(1000);
          await talk([line('洛洛', IMG.lolo, '伊格尼，你跑那麼快，等等我們啦！')]);
          enterG(4); await sleep(1000);
          await talk([line('小齒爸爸', IMG.dad, '金島的大家也來啦！阿翔，我們的位子在這邊！'), line('陸龜奶奶', IMG.tortoise, '五座島的朋友都到齊了！來，大家一起拍張照吧！')]);
          // 家長 12-15：大合照由孩子自己排（大家先回到下方的角色列）
          await talk([narr('（' + child.name + '，請你當攝影師！把大家一個一個拖到廣場上排好，排好按「📸 拍照」）')]);
          wrap.classList.add('bye'); await sleep(500); wrap.remove();
        }
        // 鏡 9：孩子排位置 → 大合照（重玩：上次排的位置先放好，可以再調整）
        lay = await arrange(V, child, opt.skip ? saved : {});
        var cnt = document.createElement('b'); cnt.className = 'fn-count'; cnt.setAttribute('data-testid', 'fn-count');
        V.layer.appendChild(cnt);
        for (var n = 3; n >= 1; n--) { cnt.textContent = n; cnt.classList.remove('go'); void cnt.offsetWidth; cnt.classList.add('go'); await sleep(900); }
        cnt.remove();
        V.flash(); shutter();
        await sleep(250);
        V.el.querySelector('#fn-cap').textContent = '綠洲餐廳開幕紀念・' + today();
        V.el.classList.add('framed');
        await sleep(900);
        await talk([narr('（3、2、1……喀擦！）'), narr('（這張照片，會一直記得今天大家一起笑的樣子）')]);
        return toSave(lay);
      } finally { V.close(); }
    }
    function today() { var d = new Date(); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(); }
    /** 2026-12-22 F1 火箭觸地（影片 8.2 秒）／備案的「轟——」：低沉的「轟隆」＋手機輕微震動（音效關掉就不出聲；減少動態效果不震） */
    function boom() {
      try { if (!rm() && navigator.vibrate) navigator.vibrate(200); } catch (e) { /* 不支援就算了 */ }
      try {
        if (A.soundOn && !A.soundOn()) return;
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        var c = shutter.c || (shutter.c = new C()), now = c.currentTime;
        if (c.state === 'suspended' && c.resume) c.resume();
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(72, now); o.frequency.exponentialRampToValueAtTime(30, now + 1.3);
        g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.55, now + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
        o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 1.6);
        var len = Math.floor(c.sampleRate * 1.2), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
        var n = c.createBufferSource(), lp = c.createBiquadFilter(), g2 = c.createGain();
        lp.type = 'lowpass'; lp.frequency.value = 180; g2.gain.value = 0.5;
        n.buffer = buf; n.connect(lp); lp.connect(g2); g2.connect(c.destination); n.start(now);
      } catch (e) { /* 音效失敗不影響畫面 */ }
    }
    /** 「喀擦」：很短的雜訊（音效關掉或失敗就不出聲） */
    function shutter() {
      try {
        if (A.soundOn && !A.soundOn()) return;
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
        var c = shutter.c || (shutter.c = new C()), len = Math.floor(c.sampleRate * 0.09), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3) * (i < len * 0.35 || i > len * 0.55 ? 1 : 0.2);
        var src = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.35; src.buffer = buf; src.connect(g); g.connect(c.destination); src.start();
      } catch (e) { /* 音效失敗不影響畫面 */ }
    }

    /** 結束卡片（鏡 10）：大合照縮圖＋通關獎勵（沿用各島共用的通關卡）。ev.clear＝_clearIsland 的結果 */
    function clearCard(child, ev, saved) {
      style();
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.className = 'clear-screen fn-end'; el.id = 'clear-screen';
        var card = A.islandCard({ testid: 'earth-end-card', badge: A.BADGE_IMG.earthClear1 || 'images/earth/resto/resto_sign.webp', title: '土島冒險完成！', quote: '「綠洲餐廳正式開幕！<br>五座島的朋友都來慶祝了！」',
          first: ev.clear.first, chest: 1, chestName: '神祕寶箱', ach: '土島通關', soon: false,
          next: '飛行員阿翔在餐廳旁等你，點他選要坐專機去哪裡！', ok: 'data-earth-ok' });   // 2026-12-20 全通後第 100 格只搭阿翔專機
        el.innerHTML = '<div class="confetti" aria-hidden="true">' + new Array(25).join('<i></i>') + '</div>' + card;
        document.body.appendChild(el);
        var t = document.createElement('div'); t.className = 'fn-thumb'; t.setAttribute('data-testid', 'fn-thumb'); t.style.backgroundImage = 'url(' + BG.lake + ')';
        var lay = fromSave(saved); if (!Object.keys(lay).length) lay = defaultLayout(9);
        photo(t, child, lay);
        var s = SIGN.lake, sg = document.createElement('b'); sg.className = 'fn-sign'; sg.textContent = SIGN_NAME;
        sg.style.cssText = 'left:' + s[0] + '%;top:' + s[1] + '%;width:' + s[2] + '%;font-size:' + (s[2] * 0.2).toFixed(2) + 'cqw'; t.appendChild(sg);
        var crown = el.querySelector('.we-crown'); if (crown) crown.replaceWith(t);
        el.querySelector('[data-earth-ok]').onclick = function () {
          el.remove(); if (A.render) A.render();
          if (!child.preview && A.announceAchievements) A.announceAchievements(child.id, ['earthClear1']);   // 卡片已列出「土島通關」，劇場不重複
          if (!child.preview && A.pilotCall) A.pilotCall(child);
          resolve();
        };
      });
    }

    return { play: play, clearCard: clearCard, assets: assets, CAST: CAST, inLake: inLake };
  };
})();
