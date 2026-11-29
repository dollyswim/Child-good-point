/* 親子集點 — 火島劇情（第 1、2 批：第 0～40 格）
 * 2026-11-29 依 docs/fire/BATCH1_2_STORYBOARD.md（家長定稿台詞）實作：
 *   第 0 格洛洛登場（只播一次）、沿路短句（經過就播）、第 5 格奧提斯只開了一道門縫（經過就觸發，⭐3）、
 *   第 30 格受損的農田（走到就停，找出奇怪的黑塊，⭐3＋故事物品）。
 * 火島的圖不放進 SHELL：走到第 40 格以前先在背景下載。
 * app.js 呼叫 CGPFire(A) 時把共用的工具傳進來（A）。 */
(function () {
  'use strict';

  window.CGPFire = function (A) {
    var store = A.store, toast = A.toast, GAME = A.GAME, sleep = A.sleep, talkSeq = A.talkSeq, charIdOf = A.charIdOf, render = A.render;
    var N = 'images/fire/npc/', I = 'images/fire/items/';
    var FIRE_NPC = {
      loloTelescope: N + 'lolo_telescope.webp', loloHappy: N + 'lolo_happy.webp', loloWorried: N + 'lolo_worried.webp',
      misWorried: N + 'mis_worried.webp', misUpset: N + 'mis_upset.webp',
      otisPeek: N + 'otis_peek.webp', otisClose: N + 'otis_close.webp',
      rumoUnsure: N + 'rumo_unsure.webp', rumoSorry: N + 'rumo_sorry.webp'
    };
    // 第 30 格田裡的東西（ok＝要找的奇怪黑塊；hint＝點錯時的溫和提示）
    var FIELD_ITEMS = [
      { id: 'black_block', name: '奇怪的黑塊', ok: true },
      { id: 'round_stone', name: '圓石頭', hint: '這是普通的圓石頭，邊邊圓圓滑滑的。' },
      { id: 'volcanic_rock', name: '火山石', hint: '這是普通的火山石，上面有很多小洞洞。' },
      { id: 'dirt_clod', name: '土塊', hint: '這是土塊，一捏就碎了。' },
      { id: 'broken_crop', name: '斷掉的葡萄藤', hint: '這是被砸斷的葡萄藤……好可憐。' }
    ];
    var ALL_ART = Object.keys(FIRE_NPC).map(function (k) { return FIRE_NPC[k]; }).concat(FIELD_ITEMS.map(function (it) { return I + it.id + '.webp'; }));

    function line(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }
    var WHO = {
      lolo: function (k) { return { who: '洛洛', img: FIRE_NPC['lolo' + k] }; },
      mis: function (k) { return { who: '米斯', img: FIRE_NPC['mis' + k] }; },
      rumo: function (k) { return { who: '魯莫', img: FIRE_NPC['rumo' + k] }; },
      me: function (child) { return { who: child.name, img: 'images/characters/v2/' + charIdOf(child) + '.webp', me: true }; }
    };
    function noStory() { return !!window.__cgpNoStory; }

    /** 火島圖片提前下載：在火島第 40 格以前，背景下載這兩批會用到的角色與物件（每張都很小） */
    var preloaded = false;
    function firePreload(board, player) {
      if (preloaded || !board || board.id !== 'fire' || player.pos > 40) return;
      preloaded = true;
      A.preloadImages(ALL_ART, 15000);
    }

    /** 地圖裝飾：洛洛還沒登場前，站在第 1 格旁港口的大岩石上拿望遠鏡看火山 */
    function fireDecor(child, board, player, scene) {
      if (board.id !== 'fire' || player.fire.intro || (scene && scene.id !== 'fire-01')) return '';
      var s = board.npcSpots && board.npcSpots['1'];
      if (!s) return '';
      return '<div class="story-guide water-npc fire-lolo" style="left:' + s[0] + 'px;top:' + s[1] + 'px;width:96px;z-index:' + Math.round(s[1] / 6) + '" role="img" aria-label="洛洛">' +
        '<img src="' + FIRE_NPC.loloTelescope + '" alt="" draggable="false"></div>';
    }

    /** 第 0 格：一上島就播洛洛登場（只播一次；獎勵：無） */
    async function fireWelcome(child) {
      var p = store.getPlayer(child.id);
      if (p.island !== 'fire' || p.fire.intro || noStory()) return;
      var me = WHO.me(child);
      await talkSeq([
        line(WHO.lolo('Telescope'), '奇怪……今天又冒黑煙了！'),
        line(me, '你好，我看到你一直在觀察火山，發生什麼事嗎？'),
        line(WHO.lolo('Happy'), '你好！我是洛洛，我沒看過你，你是從其他島來的嗎？'),
        line(me, '對啊，聽說火島的火山最近有點異常。'),
        line(WHO.lolo('Worried'), '沒錯，火山最近常發出怪聲，還有冒出奇怪的黑煙！大家都很擔心。'),
        line(WHO.lolo('Happy'), '我正想去火山那邊調查看看！你要去嗎？', { choices: [{ label: '好，一起去！', val: true, primary: true }] })
      ]);
      store.setFireFlag(child.id, 'intro', true);
      render();
    }

    // 沿路短句（經過就播一次，比照水島 WATER_NOTES；重置任務後會再播）
    var FIRE_NOTES = {
      2: { id: 'n2', who: 'lolo', k: 'Happy', text: '這裡是港口村，大家都住在白色的房子裡喔！' },
      3: { id: 'n3', who: 'me', text: '大家走路的時候，都會抬頭看一下火山耶。' },
      4: { id: 'n4', who: 'lolo', k: 'Worried', text: '最近黑煙和巨響變多了，大家都有點擔心。' },
      8: { id: 'n8', who: 'lolo', k: 'Happy', text: '看！那是村子中間的團結火堆，以前晚上村民們都會圍在這裡。' },
      10: { id: 'n10', who: 'lolo', k: 'Worried', text: '可是最近黑煙和巨響，讓圍火堆的人變少了……' },
      14: { id: 'n14', who: 'me', text: '遠方又傳來「轟——」的一聲！' },
      18: { id: 'n18', who: 'lolo', k: 'Telescope', text: '聲音好像是從山那邊傳來的，我們往山上走看看。' },
      21: { id: 'n21', who: 'me', text: '哇，火山變得好大！好像就在頭上！' },
      23: { id: 'n23', who: 'lolo', k: 'Happy', text: '這裡是火島的農園，葡萄和橄欖都是大家辛苦種的。' },
      26: { id: 'n26', who: 'me', text: '田邊怎麼有一個一個焦黑的小坑？' },
      29: { id: 'n29', who: 'lolo', k: 'Worried', text: '前面的田好像發生了什麼事耶……我們去問問農夫吧！' },
      33: { id: 'n33', who: 'me', text: '哎呀，田裡被砸壞了……是誰做的呢？' },
      36: { id: 'n36', who: 'lolo', k: 'Telescope', text: '農夫們說的岩石巨怪，就住在上面的懸岩峭壁。' },   // 2026-11-29 家長修改
      39: { id: 'n39', who: 'lolo', k: 'Happy', text: '就在那邊！我們去看看吧！' }   // 2026-11-29 家長修改
    };
    /** 這次走過的格子有沒看過的沿路短句：依序播出 */
    async function fireNotes(child, visited) {
      var p = store.getPlayer(child.id);
      if (p.island !== 'fire' || noStory()) return;
      var list = visited.filter(function (n, i) { return FIRE_NOTES[n] && visited.indexOf(n) === i; });
      for (var i = 0; i < list.length; i++) {
        var F = FIRE_NOTES[list[i]];
        if (!store.markFireNote(child.id, F.id)) continue;
        await talkSeq([line(F.who === 'me' ? WHO.me(child) : WHO.lolo(F.k), F.text)]);
      }
    }

    /** 火島任務入口（runStory 遇到火島時改走這裡）：每一關自己完成資料寫入 */
    async function fireTask(child, id) {
      if (id === 'otis') return fireOtis(child);
      if (id === 'farm') return fireFarm(child);
    }
    function fireDone(child, id) {
      var first = store.completeStory(child.id, id);
      if (first) toast('⭐ 完成任務「' + GAME.STORIES[id].name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      return first;
    }

    /**
     * 第 5 格：奧提斯只開了一道門縫（經過就觸發，⭐3）。
     * 地圖上門開一條縫、奧提斯探頭 → 門「砰」地關上 → 對話 3 句。
     * 嚴格禁止：門後亮光、鑰匙、機械聲、石門影子、洛洛若有所思（只用家長定稿的圖與台詞）。
     */
    async function fireOtis(child) {
      var board = store.getBoard(child.id), s = board.npcSpots && board.npcSpots['5'], world = document.getElementById('map-world');
      var el = null;
      if (s && world) {
        el = document.createElement('div');
        el.className = 'fire-otis'; el.id = 'fire-otis'; el.setAttribute('aria-hidden', 'true');
        el.style.left = s[0] + 'px'; el.style.top = s[1] + 'px'; el.style.zIndex = 1400;
        el.innerHTML = '<img src="' + FIRE_NPC.otisPeek + '" alt="" draggable="false">';
        world.appendChild(el);
        await sleep(A.reduceMotion ? 600 : 1600);
        el.innerHTML = '<img src="' + FIRE_NPC.otisClose + '" alt="" draggable="false">';
        el.classList.add('slam');
        await sleep(A.reduceMotion ? 500 : 1000);
      }
      await talkSeq([
        line(WHO.me(child), '咦？剛剛是不是有人在看我們？'),
        line(WHO.lolo('Happy'), '那是奧提斯爺爺，他習慣一個人住，不太喜歡跟人說話。'),
        line(WHO.me(child), '原來如此，繼續往前走吧！')
      ]);
      if (el) { el.classList.add('bye'); setTimeout(function () { el.remove(); }, 500); }
      fireDone(child, 'otis');
    }

    /**
     * 第 30 格：受損的農田（走到就停、完成才能往前，⭐3＋故事物品「奇怪的黑塊」）。
     * 米斯、魯莫對話 6 句 → 在田裡找出奇怪的黑塊（不計時、點錯只有溫和提示）→ 對話 4 句。
     * 禁止：任何人說「一定是火箭」；不提伊格尼。
     */
    async function fireFarm(child) {
      await talkSeq([
        line(WHO.mis('Upset'), '可惡！到底是誰！'),
        line(WHO.mis('Worried'), '最近天天有黑煙和巨響，還有硬硬的東西掉進田裡！'),
        line(WHO.mis('Worried'), '這樣下去，我們要怎麼種田？'),
        line(WHO.rumo('Unsure'), '昨天我在田附近看到岩石巨怪的腳印！'),
        line(WHO.rumo('Unsure'), '這些怪怪的石頭大概是牠丟的！真是可惡！'),
        line(WHO.mis('Upset'), '可惡！我們應該聯合村裡的居民，阻止岩石巨怪靠近我們的村莊！', { choices: [{ label: '我來看看田裡', val: true, primary: true }] })
      ]);
      await findBlock();
      store.setFireFlag(child.id, 'block', true);
      toast('🎒 「奇怪的黑塊」收進背包了！（故事物品）', 'pos');
      await talkSeq([
        line(WHO.me(child), '這個黑塊的邊邊好平……真的是石頭嗎？'),
        line(WHO.lolo('Happy'), '先收著吧，說不定以後用得到。'),
        line(WHO.lolo('Happy'), '不然我們帶著這些，去問問岩石巨怪吧！'),
        line(WHO.mis('Worried'), '好吧……你們要小心一點，說不定牠會攻擊你們。')
      ]);
      fireDone(child, 'farm');
    }
    /** 田裡找出奇怪的黑塊：5 樣東西隨機擺放；點錯溫和提示、不扣分、不計時；點對黑塊放大閃一下 */
    var FIELD_SPOTS = [[24, 28], [72, 24], [48, 52], [22, 78], [74, 76]];
    function findBlock() {
      return new Promise(function (resolve) {
        var spots = FIELD_SPOTS.slice();
        for (var i = spots.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
        var el = document.createElement('div');
        el.className = 'fire-find'; el.id = 'fire-find'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '找出奇怪的黑塊');
        el.innerHTML = '<div class="ff-box"><h2>🔎 找找看</h2><p class="ff-say" aria-live="polite">田裡有一個東西看起來怪怪的，和石頭不一樣，找找看！</p>' +
          '<div class="ff-field">' + FIELD_ITEMS.map(function (it, k) {
            return '<button type="button" class="ff-item" data-ff="' + it.id + '" data-testid="ff-' + it.id + '" style="left:' + spots[k][0] + '%;top:' + spots[k][1] + '%" aria-label="' + it.name + '">' +
              '<img src="' + I + it.id + '.webp" alt="" draggable="false"></button>';
          }).join('') + '</div><div class="ff-acts"></div></div>';
        document.body.appendChild(el);
        var say = el.querySelector('.ff-say'), done = false;
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-ff]');
          if (!b || done) return;
          var it = FIELD_ITEMS.filter(function (x) { return x.id === b.getAttribute('data-ff'); })[0];
          if (!it.ok) {
            say.textContent = it.hint + '再找找看！';
            b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope');
            return;
          }
          done = true;
          el.classList.add('got');
          b.classList.add('found');
          say.textContent = '邊緣平平的……好像被切過一樣！';
          setTimeout(function () {
            var acts = el.querySelector('.ff-acts');
            acts.innerHTML = '<button type="button" class="btn primary block" data-ff-ok>🎒 收進背包</button>';
            acts.querySelector('[data-ff-ok]').onclick = function () { el.remove(); resolve(); };
          }, A.reduceMotion ? 100 : 900);
        });
      });
    }

    return { FIRE_NPC: FIRE_NPC, FIRE_NOTES: FIRE_NOTES, firePreload: firePreload, fireDecor: fireDecor, fireWelcome: fireWelcome, fireNotes: fireNotes, fireTask: fireTask };
  };
})();
