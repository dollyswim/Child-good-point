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
      rumoUnsure: N + 'rumo_unsure.webp', rumoSorry: N + 'rumo_sorry.webp',
      // 2026-11-30 第 3 批：咚咚（岩石巨怪）6 個姿勢
      ddStack: N + 'dongdong_stack.webp', ddSad: N + 'dongdong_sad.webp', ddFix: N + 'dongdong_fix.webp',
      ddShake: N + 'dongdong_shake.webp', ddNod: N + 'dongdong_nod.webp', ddLead: N + 'dongdong_lead.webp'
    };
    // 2026-12-01 第 4 批＋第 1 天：伊格尼 4 個表情、基地核心場景、飛行夾爪、回收車
    var IGNI = { rage: N + 'igni_rage.webp', annoyed: N + 'igni_annoyed.webp', sorry: N + 'igni_sorry.webp', calm: N + 'igni_calm.webp' };
    var CORE = { bg: 'images/fire/task/base_core.webp', droneOpen: I + 'drone_open.webp', droneHold: I + 'drone_hold.webp', cart: I + 'recycle_cart.webp', field: 'images/fire/task/field_find.webp',
      clawBg: 'images/fire/task/field_claw.webp', body: I + 'drone_body.webp', clawOpen: I + 'claw_open.webp', clawShut: I + 'claw_closed.webp' };   // 2026-12-01 娃娃機版分件
    var BATCH4_ART = [IGNI.rage, IGNI.annoyed, IGNI.sorry, IGNI.calm, CORE.bg, CORE.cart, CORE.clawBg, CORE.body, CORE.clawOpen, CORE.clawShut].concat(['part_plate', 'part_bracket', 'part_pipe', 'part_gear'].map(function (n) { return I + n + '.webp'; }));
    // 2026-12-03 第 5 批（docs/fire/BATCH5_STORYBOARD.md）：第 2 天車庫、村莊廣場（冒煙版）、奧提斯 2 張、祖傳石門（沒啟動／發光）、無人機遙控器
    var T5 = 'images/fire/task/';
    var B5 = { garage: T5 + 'tunnel_garage.webp', plaza: T5 + 'village_plaza.webp', smoke: T5 + 'village_plaza_smoke.webp', gateIdle: T5 + 'gate_idle.webp', gateGlow: T5 + 'gate_glow.webp',
      otisTalk: N + 'otis_talk.webp', otisSmile: N + 'otis_smile.webp', remote: I + 'drone_remote.webp' };
    var BATCH5_ART = Object.keys(B5).map(function (k) { return B5[k]; });
    var VILLAGE = { bg: 'images/fire/task/stone_village.webp', up: I + 'statue_up.webp', fallen: I + 'statue_fallen.webp', stone: I + 'dongdong_stone.webp', block: I + 'black_block.webp' };
    // 第 30 格田裡的東西（ok＝要找的奇怪黑塊；hint＝點錯時的溫和提示）
    var FIELD_ITEMS = [
      { id: 'black_block', name: '奇怪的黑塊', ok: true },
      { id: 'round_stone', name: '圓石頭', hint: '這是普通的圓石頭，邊邊圓圓滑滑的。' },
      { id: 'volcanic_rock', name: '火山石', hint: '這是普通的火山石，上面有很多小洞洞。' },
      { id: 'dirt_clod', name: '土塊', hint: '這是土塊，一捏就碎了。' },
      { id: 'broken_crop', name: '斷掉的葡萄藤', hint: '這是被砸斷的葡萄藤……好可憐。' }
    ];
    var ALL_ART = ['images/fire/map/otis_door.webp', 'images/fire/task/field_find.webp'].concat(Object.keys(FIRE_NPC).filter(function (k) { return k !== 'otisPeek' && k !== 'otisClose' && k.indexOf('dd') !== 0; }).map(function (k) { return FIRE_NPC[k]; })).concat(FIELD_ITEMS.map(function (it) { return I + it.id + '.webp'; }));

    var BATCH3_ART = ['ddStack', 'ddSad', 'ddFix', 'ddShake', 'ddNod', 'ddLead'].map(function (k) { return FIRE_NPC[k]; }).concat([VILLAGE.bg, VILLAGE.up, VILLAGE.fallen, VILLAGE.stone]);

    function line(w, text, extra) { return Object.assign({}, w, { text: text }, extra || {}); }
    var WHO = {
      lolo: function (k) { return { who: '洛洛', img: FIRE_NPC['lolo' + k] }; },
      mis: function (k) { return { who: '米斯', img: FIRE_NPC['mis' + k] }; },
      rumo: function (k) { return { who: '魯莫', img: FIRE_NPC['rumo' + k] }; },
      // 咚咚不說話：對話框只放旁白（括號），頭像是牠的姿勢；取名前叫「岩石巨怪」
      // 伊格尼：冷靜下來自我介紹之前叫「發明家」（第 66～79 格、第 80 格開頭都不提名字）
      igni: function (k, named) { return { who: named ? '伊格尼' : '發明家', img: IGNI[k] }; },
      giant: function (k, named) { return { who: named ? '咚咚' : '岩石巨怪', img: FIRE_NPC['dd' + k] }; },
      me: function (child) { return { who: child.name, img: 'images/characters/v2/' + charIdOf(child) + '.webp', me: true }; },
      otis: function (k) { return { who: '奧提斯', img: k === 'Smile' ? B5.otisSmile : B5.otisTalk }; }   // 2026-12-03 第 5 批：嚴肅地說話／放心微笑
    };
    function noStory() { return !!window.__cgpNoStory; }

    /** 火島圖片提前下載：在火島第 40 格以前，背景下載這兩批會用到的角色與物件（每張都很小） */
    var preloaded = false, preloaded3 = false, preloaded4 = false, preloaded5 = false;
    function firePreload(board, player) {
      if (!board || board.id !== 'fire') return;
      if (!preloaded && player.pos <= 40) { preloaded = true; A.preloadImages(ALL_ART, 15000); }
      if (!preloaded3 && player.pos >= 33 && player.pos <= 65) { preloaded3 = true; A.preloadImages(BATCH3_ART, 15000); }   // 第 3 批：第 33 格起先下載
      if (!preloaded4 && player.pos >= 60 && player.pos <= 80) { preloaded4 = true; A.preloadImages(BATCH4_ART, 15000); }   // 第 4 批：第 60 格起先下載
      if (!preloaded5 && player.pos >= 76 && player.pos <= 80) { preloaded5 = true; A.preloadImages(BATCH5_ART, 20000); }   // 第 5 批：第 76 格起先下載（約 700KB）
    }

    // 2026-11-30 家長：洛洛原本站在第 1 格旁的預留空地（x 360、y 1250），太靠左下角、被商店按鈕擋住 → 移到起點畫面的正中間（港口大岩石右邊）
    var LOLO_SPOT = [328, 1153];   // 2026-11-30 家長畫的位置：港口大岩石上面
    /** 地圖裝飾：洛洛還沒登場前，站在第 1 格旁港口的大岩石上拿望遠鏡看火山 */
    function fireDecor(child, board, player, scene) {
      if (board.id !== 'fire') return '';
      if (scene && scene.id === 'fire-03') {   // 第 55 格完成後：咚咚站在金屬門前等大家（帶路）
        var d = [740, 300];   // 2026-12-01 家長：咚咚站在金屬門右邊（家長圈的位置），放大 2 倍（牠是巨怪）
        return player.story.dongdong ? '<div class="story-guide water-npc fire-dongdong" style="left:' + d[0] + 'px;top:' + d[1] + 'px;width:240px;z-index:' + Math.round(d[1] / 6) + '" role="img" aria-label="咚咚在前面帶路">' +
          '<img src="' + FIRE_NPC.ddLead + '" alt="" draggable="false"></div>' : '';
      }
      if (scene && scene.id !== 'fire-01') return '';
      var out = '';
      // 2026-11-30 家長：走到第 2 格以後，奧提斯家的門就開著、奧提斯在門後探頭（第 5 格事件完成才關上）
      if (!player.story.otis && player.pos >= 2) out += otisDoorHtml('');
      if (player.fire.intro) return out;
      var s = LOLO_SPOT;
      return out + '<div class="story-guide water-npc fire-lolo" style="left:' + s[0] + 'px;top:' + s[1] + 'px;width:96px;z-index:' + Math.round(s[1] / 6) + '" role="img" aria-label="洛洛">' +
        '<img src="' + FIRE_NPC.loloTelescope + '" alt="" draggable="false"></div>';
    }
    /**
     * 奧提斯開門探頭（2026-11-30 Codex 改 S1 原圖，只取門口那一塊當蓋圖 → 蓋在原本關著的門上，看不出接縫）
     * 位置＝S1 地圖座標（x 359、y 770，128×202）；拿掉蓋圖＝門關上
     */
    var OTIS_PATCH = { src: 'images/fire/map/otis_door.webp', x: 359, y: 770, w: 128, h: 202 };
    function otisDoorHtml(cls) {
      return '<img class="fire-otis-door ' + cls + '" id="fire-otis-door" src="' + OTIS_PATCH.src + '" alt="" aria-hidden="true" draggable="false" style="left:' + OTIS_PATCH.x + 'px;top:' + OTIS_PATCH.y + 'px;width:' + OTIS_PATCH.w + 'px;height:' + OTIS_PATCH.h + 'px">';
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
      39: { id: 'n39', who: 'lolo', k: 'Happy', text: '就在那邊！我們去看看吧！' },   // 2026-11-29 家長修改
      // 2026-11-30 第 3 批（第 41～54 格：先留住一點誤會，只聽到聲音、看到影子；第 55 格之後才叫「咚咚」）
      41: { id: 'n41', who: 'lolo', k: 'Telescope', text: '這裡就是火山峭壁，岩石巨怪就住在這一帶。' },
      43: { id: 'n43', who: 'me', text: '旁邊的岩漿瀑布好壯觀！路也越來越陡了。' },
      46: { id: 'n46', who: 'me', text: '咦？遠遠的傳來「咚……咚……咚……」的聲音。' },
      49: { id: 'n49', who: 'lolo', k: 'Worried', text: '你看那邊！有個好大的影子在搬石頭……' },
      // 第 51 格「牠真的在堆石頭……難道是要丟到農田裡？」2026-11-30 家長刪除
      53: { id: 'n53', who: 'lolo', k: 'Happy', text: '記得喔，我們是來問清楚的，不是來抓壞蛋的。' },
      57: { id: 'n57', who: 'me', text: '咚咚指著地上……這裡也有一塊黑塊！' },
      60: { id: 'n60', who: 'lolo', k: 'Worried', text: '這些碎片越往上越多，好像是從山上面來的。' },
      63: { id: 'n63', who: 'me', text: '這些碎片跟岩石不一樣，也不像咚咚身上的石頭。' },
      // 2026-12-01 第 4 批（第 66～79 格：三個人走進基地，越看越像人造的機器；不提伊格尼、火星）
      66: { id: 'n66', who: 'me', text: '哇！好長的金屬通道，到處都是管子！' },
      68: { id: 'n68', who: 'lolo', k: 'Worried', text: '牆上的燈一閃一閃的……裡面可能有人。' },
      70: { id: 'n70', lines: [['giant', 'Lead', '（咚咚撿起地上一塊黑塊，和牆上的金屬板比了比）'], ['me', '', '咚咚找到的黑塊，跟牆上的金屬板一模一樣！']] },
      74: { id: 'n74', who: 'lolo', k: 'Worried', text: '這裡到處都是機器……不像是天然的山洞。' },
      78: { id: 'n78', who: 'me', text: '前面傳來「轟——」的聲音，就是我們在村子裡聽到的那種！' },
      // 第 65 格：岩石後面的金屬門（經過就播、沒有星星；2026-11-30 家長選）。不提基地主人、伊格尼、火箭、火星
      65: { id: 'n65', lines: [['lolo', 'Worried', '岩石後面……有一扇金屬門！'], ['me', '', '火山裡怎麼會有門？'], ['lolo', 'Happy', '我在火島住這麼久，從來不知道這裡有門……'],
        ['giant', 'Lead', '（咚咚走到門邊，回頭等你們）'], ['me', '', '我們三個一起進去看看吧！']] }
    };
    /** 這次走過的格子有沒看過的沿路短句：依序播出 */
    async function fireNotes(child, visited) {
      var p = store.getPlayer(child.id);
      if (p.island !== 'fire' || noStory()) return;
      var list = visited.filter(function (n, i) { return FIRE_NOTES[n] && visited.indexOf(n) === i; });
      for (var i = 0; i < list.length; i++) {
        var F = FIRE_NOTES[list[i]];
        await playNote(child, F);
      }
    }
    async function playNote(child, F) {
      if (!store.markFireNote(child.id, F.id)) return;
      var rows = F.lines || [[F.who, F.k, F.text]];
      await talkSeq(rows.map(function (r) { return line(r[0] === 'me' ? WHO.me(child) : r[0] === 'giant' ? WHO.giant(r[1], true) : WHO.lolo(r[1]), r[2]); }));
    }

    /** 火島任務入口（runStory 遇到火島時改走這裡）：每一關自己完成資料寫入 */
    async function fireTask(child, id) {
      if (id === 'otis') return fireOtis(child);
      if (id === 'farm') return fireFarm(child);
      if (id === 'dongdong') return fireDongdong(child);
      if (/^igniDay[123]$/.test(id)) return fire80(child, id);
    }
    /**
     * 第 80 格三天（2026-12-03 第 5 批）：劇情日當天不能接著看下一天；第二次以上走火島（done80）三天一天連著演完。
     */
    async function fire80(child, id) {
      if (!child.preview && store.fireRestToday(child.id)) { toast('今天的劇情冒險已經完成了，下次出發再繼續喔！'); return; }
      for (;;) {
        if (id === 'igniDay1') await fireDay1(child);
        else if (id === 'igniDay2') await fireDay2(child);
        else await fireDay3(child);
        if (child.preview || store.fireRestToday(child.id)) return;
        var next = store.waterTaskHere(child.id);
        if (!next || next === id || !/^igniDay[23]$/.test(next) || !store.getPlayer(child.id).story[id]) return;   // 中途離開、或第 3 天演完
        id = next;
      }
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
    // 2026-11-30 家長：第 2 格起門就開著、奧提斯探頭；走過第 5 格時鏡頭移過去，停 1.5 秒讓孩子看清楚 →「砰」關門（拿掉蓋圖、動作線、畫面一震）
    async function fireOtis(child) {
      var world = document.getElementById('map-world'), el = document.getElementById('fire-otis-door');
      if (world) {
        if (!el) {   // 一次就跳過第 2～5 格：現在才開門
          world.insertAdjacentHTML('beforeend', otisDoorHtml('in'));
          el = document.getElementById('fire-otis-door');
          await sleep(A.reduceMotion ? 300 : 900);
        }
        await sleep(A.reduceMotion ? 800 : 1500);
        el.classList.add('bye');
        world.insertAdjacentHTML('beforeend', '<span class="otis-bang" id="otis-bang" aria-hidden="true" style="left:' + (OTIS_PATCH.x + 70) + 'px;top:' + (OTIS_PATCH.y + 90) + 'px"><i></i><i></i><i></i></span>');
        var view = document.getElementById('map-view');
        if (view && !A.reduceMotion) { view.classList.remove('otis-shake'); void view.offsetWidth; view.classList.add('otis-shake'); }
        await sleep(A.reduceMotion ? 300 : 800);
        el.remove();
        var bang = document.getElementById('otis-bang'); if (bang) bang.remove();
        if (view) view.classList.remove('otis-shake');
      }
      await talkSeq([
        line(WHO.me(child), '咦？剛剛是不是有人在看我們？'),
        line(WHO.lolo('Happy'), '那是奧提斯爺爺，他習慣一個人住，不太喜歡跟人說話。'),
        line(WHO.me(child), '原來如此，繼續往前走吧！')
      ]);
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
        line(WHO.me(child), '這些黑塊的邊邊都好平……真的是石頭嗎？'),
        line(WHO.lolo('Happy'), '先收著吧，說不定以後用得到。'),
        line(WHO.lolo('Happy'), '不然我們帶著這些，去問問岩石巨怪吧！'),
        line(WHO.mis('Worried'), '好吧……你們要小心一點，說不定牠會攻擊你們。')
      ]);
      fireDone(child, 'farm');
    }
    /**
     * 田裡找出奇怪的黑塊（2026-11-29 家長改版：比照燈籠魚找東西，但不是黑暗場景，改用放大鏡）
     * - 背景：山坡農園地圖裡那片受損的田（scene02 局部）；5 樣東西縮小散在田裡（位置隨機）
     * - 拖著放大鏡看田裡；點放大鏡裡的東西 → 再放大仔細端詳（點錯溫和提示、不扣分、不計時）
     * - 端詳到奇怪的黑塊：閃一下 →「邊緣平平的……好像被切過一樣！」→ 收進背包
     */
    // 2026-11-29 家長第二次調整：放大鏡縮小一半、田裡 10 樣東西（可以重複）、黑塊要找到 3 塊才完成、東西再小一點
    // 背景：2026-11-30 換上家長 Gemini 新背景（docs/fire/FIND_BG_PROMPT.md）：整張都是熱鬧的田地，東西可以撒滿整張（留邊 6%）
    var FIELD_BG = { src: 'images/fire/task/field_find.webp', size: 100, x: 50, y: 50 };
    var FIELD_AREA = [[6, 94, 8, 92]];   // 可以放東西的範圍 [x0, x1, y0, y1]（畫面百分比）
    var FIELD_COUNT = 10, BLOCK_GOAL = 3;
    var LENS = { d: 0.21, zoom: 2.3 };   // 放大鏡直徑＝畫面寬度 21%、放大 2.3 倍
    /** 這一局的 10 樣東西：黑塊 3 塊＋其他 4 種各 1 樣＋隨機再 3 樣；位置隨機、互相不重疊、稍微轉個角度 */
    function fieldLayout() {
      var decoys = FIELD_ITEMS.filter(function (it) { return !it.ok; }), list = [];
      for (var b = 0; b < BLOCK_GOAL; b++) list.push(FIELD_ITEMS[0]);
      list = list.concat(decoys);
      while (list.length < FIELD_COUNT) list.push(decoys[Math.floor(Math.random() * decoys.length)]);
      for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
      var weight = FIELD_AREA.map(function (r) { return (r[1] - r[0]) * (r[3] - r[2]); }), total = weight.reduce(function (m, v) { return m + v; }, 0);
      function pick() {
        var u = Math.random() * total, k = 0;
        while (u > weight[k]) { u -= weight[k]; k++; }
        var r = FIELD_AREA[k];
        return [r[0] + Math.random() * (r[1] - r[0]), r[2] + Math.random() * (r[3] - r[2])];
      }
      var gap = 9, spots = [];
      for (var tries = 0; spots.length < list.length; tries++) {
        if (tries > 400) { gap -= 1; tries = 0; spots = []; }   // 擠不下就把間距放小一點重排
        var c = pick();
        if (spots.every(function (o) { return Math.hypot(o[0] - c[0], (o[1] - c[1]) * 0.75) >= gap; })) spots.push(c);
      }
      return list.map(function (it, k) { return { it: it, x: spots[k][0], y: spots[k][1], rot: Math.round(Math.random() * 60 - 30), got: false }; });
    }
    function findBlock() {
      var items = fieldLayout(), found = 0;
      var P = A.partyPanel({ title: '🔎 找出奇怪的黑塊', sub: '拖著放大鏡看看田裡，覺得怪怪的東西，在放大鏡裡點一下仔細看' }, null, 'water-panel fire-find-panel');
      var bg = 'background-image:url(' + FIELD_BG.src + ');background-size:' + FIELD_BG.size + '% auto;background-position:' + FIELD_BG.x + '% ' + FIELD_BG.y + '%';
      function scene(real) {
        return '<div class="ff-scene" style="' + bg + '">' + items.map(function (o, k) {
          return '<span class="ff-item" data-k="' + k + '"' + (real ? ' data-ff="' + o.it.id + '" data-testid="ff-' + o.it.id + '"' : '') + ' style="left:' + o.x.toFixed(1) + '%;top:' + o.y.toFixed(1) + '%;--rot:' + o.rot + 'deg">' +
            '<img src="' + I + o.it.id + '.webp" alt="" draggable="false"></span>';
        }).join('') + '</div>';
      }
      var art = P.art;
      art.classList.add('ff-art');
      art.setAttribute('role', 'application'); art.setAttribute('aria-label', '田裡的東西：拖著放大鏡找找看');
      art.innerHTML = scene(true) + '<div class="ff-lens" aria-hidden="true"><div class="ff-lens-in">' + scene(false) + '</div></div><div class="ff-look" hidden></div>';
      P.tools.innerHTML = '<p class="ff-say" aria-live="polite">田裡藏著 ' + BLOCK_GOAL + ' 塊奇怪的東西，和石頭不一樣，找找看！</p><span class="party-count ff-count" data-testid="ff-count">黑塊 0 / ' + BLOCK_GOAL + '</span>';
      var lens = art.querySelector('.ff-lens'), lensIn = lens.querySelector('.ff-scene'), look = art.querySelector('.ff-look'), say = P.tools.querySelector('.ff-say'), count = P.tools.querySelector('.ff-count');
      var lx = 50, ly = 50;
      function dims() { var W = art.clientWidth, H = art.clientHeight; return { W: W, H: H, r: W * LENS.d / 2 }; }
      function place() {
        var D = dims(), x = lx / 100 * D.W, y = ly / 100 * D.H, Z = LENS.zoom;
        lens.style.left = (x - D.r) + 'px'; lens.style.top = (y - D.r) + 'px'; lens.style.width = lens.style.height = (2 * D.r) + 'px';
        lensIn.style.width = D.W + 'px'; lensIn.style.height = D.H + 'px';
        lensIn.style.transform = 'translate(' + (D.r - x * Z) + 'px,' + (D.r - y * Z) + 'px) scale(' + Z + ')';
      }
      /** 點在放大鏡裡：換算回田裡的真實位置，看有沒有點到東西（已經收起來的黑塊不算） */
      function hitInLens(px, py) {
        var D = dims(), x = lx / 100 * D.W, y = ly / 100 * D.H;
        if (Math.hypot(px - x, py - y) > D.r) return null;
        var rx = x + (px - x) / LENS.zoom, ry = y + (py - y) / LENS.zoom, best = -1, bd = 1e9;
        items.forEach(function (o, k) {
          if (o.got) return;
          var d = Math.hypot(o.x / 100 * D.W - rx, o.y / 100 * D.H - ry);
          if (d < D.W * 0.035 && d < bd) { bd = d; best = k; }
        });
        return { k: best };
      }
      place();
      window.addEventListener('resize', place);
      return new Promise(function (resolve) {
        var drag = null, busy = false;
        function pt(e) { var R = art.getBoundingClientRect(); return { x: e.clientX - R.left, y: e.clientY - R.top }; }
        function moveTo(x, y) { var D = dims(); lx = Math.max(0, Math.min(100, x / D.W * 100)); ly = Math.max(0, Math.min(100, y / D.H * 100)); place(); }
        art.addEventListener('pointerdown', function (e) {
          if (busy) return;
          var p = pt(e), hit = hitInLens(p.x, p.y);
          if (hit && hit.k >= 0) { inspect(hit.k); return; }
          var D = dims();
          if (hit) drag = { dx: lx / 100 * D.W - p.x, dy: ly / 100 * D.H - p.y };   // 抓著放大鏡拖
          else { drag = { dx: 0, dy: 0 }; moveTo(p.x, p.y); }                       // 點放大鏡外面：放大鏡移過去
          try { art.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能點 */ }
        });
        art.addEventListener('pointermove', function (e) { if (!drag) return; var p = pt(e); moveTo(p.x + drag.dx, p.y + drag.dy); });
        art.addEventListener('pointerup', function () { drag = null; });
        art.addEventListener('pointercancel', function () { drag = null; });
        /** 仔細端詳：東西再放大到畫面中間；黑塊收起來（田裡和放大鏡裡都拿掉），找到 3 塊才完成 */
        function inspect(k) {
          var o = items[k], it = o.it, last = false;
          busy = true; drag = null;
          if (it.ok) {
            o.got = true; found++; last = found >= BLOCK_GOAL;
            art.querySelectorAll('.ff-item[data-k="' + k + '"]').forEach(function (el) { el.classList.add('got'); });
            count.textContent = '黑塊 ' + found + ' / ' + BLOCK_GOAL;
          }
          var msg = !it.ok ? it.hint : last ? '找到 ' + BLOCK_GOAL + ' 塊了！邊緣都平平的……好像被切過一樣！' : '邊緣平平的……好像被切過一樣！還有 ' + (BLOCK_GOAL - found) + ' 塊！';
          var btn = !it.ok ? '<button type="button" class="btn" data-ff-back>🔎 再找找</button>'
            : last ? '<button type="button" class="btn primary" data-ff-ok>🎒 收進背包</button>' : '<button type="button" class="btn primary" data-ff-back>👍 收起來，繼續找</button>';
          look.hidden = false;
          look.innerHTML = '<div class="ff-look-item' + (it.ok ? ' ok' : '') + '"><img src="' + I + it.id + '.webp" alt="' + it.name + '" draggable="false" style="--rot:' + o.rot + 'deg"></div>' +
            '<p class="ff-look-say">' + msg + '</p>' + btn;
          say.textContent = !it.ok ? '不是它……再找找看！' : last ? '奇怪的黑塊全部找到了！' : '找到 ' + found + ' 塊了，田裡還有！';
          look.querySelector('button').onclick = function () {
            if (last) { window.removeEventListener('resize', place); P.shade.remove(); resolve(); return; }
            look.hidden = true; look.innerHTML = ''; busy = false;
          };
        }
      });
    }


    // ---------- 第 55 格：岩石巨怪的石頭村莊（2026-11-30 第 3 批；台詞 docs/fire/BATCH3_STORYBOARD.md 家長定稿）----------
    // 同一個場景四幕：誤會 → 偷看石頭村莊（點 3 個地方）→ 黑塊和石頭比一比（拖曳）→ 選怎麼問、道歉、取名。巨怪完全不說話，只有姿勢和括號旁白。
    var VILLAGE_SPOTS = [   // 石頭村莊圖上可以點的 3 個地方（畫面百分比）
      { id: 'houses', x: 27, y: 70, who: 'me', text: '這些小石頭排得好整齊，好像村子裡的大家。' },
      { id: 'field', x: 30, y: 33, who: 'lolo', text: '還用葉子排成一塊一塊的農田耶！' },
      { id: 'alone', x: 76, y: 25, who: 'me', text: '那邊有一個好遠好遠的……是牠自己嗎？' }
    ];
    function villageStage() {
      var el = document.createElement('div');
      el.className = 'fire-village'; el.id = 'fire-village'; el.setAttribute('aria-label', '岩石巨怪的石頭村莊');
      el.innerHTML = '<div class="fv-box"><div class="fv-scene" style="background-image:url(' + VILLAGE.bg + ')">' +
        '<img class="fv-giant" id="fv-giant" src="' + FIRE_NPC.ddStack + '" alt="岩石巨怪" draggable="false">' +
        '<div class="fv-inset" id="fv-inset" hidden></div><div class="fv-play" id="fv-play"></div></div>' +
        '<p class="fv-say" id="fv-say" aria-live="polite"></p></div>';
      document.body.appendChild(el);
      var giant = el.querySelector('#fv-giant'), inset = el.querySelector('#fv-inset'), play = el.querySelector('#fv-play'), say = el.querySelector('#fv-say');
      return {
        el: el, play: play,
        pose: function (k) { giant.src = FIRE_NPC['dd' + k]; giant.classList.remove('bump'); void giant.offsetWidth; giant.classList.add('bump'); },
        inset: function (html, pos) { inset.className = 'fv-inset' + (pos ? ' ' + pos : ''); if (!html) { inset.hidden = true; inset.innerHTML = ''; return; } inset.hidden = false; inset.innerHTML = html; },
        say: function (t) { say.textContent = t || ''; },
        shake: function () { if (A.reduceMotion) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
        close: function () { el.remove(); }
      };
    }
    /** 第二幕互動：點石頭村莊的 3 個地方（都點過才繼續） */
    function peekVillage(child, V) {
      return new Promise(function (resolve) {
        var seen = {};
        V.say('點點看石頭村莊裡的 3 個地方（0 / 3）');
        V.play.innerHTML = VILLAGE_SPOTS.map(function (sp) {
          return '<button type="button" class="fv-spot" data-spot="' + sp.id + '" data-testid="fv-' + sp.id + '" style="left:' + sp.x + '%;top:' + sp.y + '%" aria-label="看看這裡"></button>';
        }).join('');
        var busy = false;
        V.play.onclick = async function (e) {
          var b = e.target.closest('[data-spot]');
          if (!b || busy) return;
          var sp = VILLAGE_SPOTS.filter(function (x) { return x.id === b.getAttribute('data-spot'); })[0];
          busy = true;
          await talkSeq([line(sp.who === 'me' ? WHO.me(child) : WHO.lolo('Happy'), sp.text)]);
          busy = false;
          if (!seen[sp.id]) { seen[sp.id] = true; b.classList.add('seen'); }
          var n = Object.keys(seen).length;
          V.say('點點看石頭村莊裡的 3 個地方（' + n + ' / 3）');
          if (n >= VILLAGE_SPOTS.length) { V.play.onclick = null; V.play.innerHTML = ''; V.say(''); resolve(); }
        };
      });
    }
    /** 第三幕互動：把黑塊拖到巨怪的石頭旁邊比一比（點一下黑塊也會自己移過去） */
    function compareBlock(V) {
      return new Promise(function (resolve) {
        V.say('把黑塊拖到石頭旁邊，比一比！');
        V.play.innerHTML = '<div class="fv-cmp"><img class="fv-stone" src="' + VILLAGE.stone + '" alt="岩石巨怪的石頭" draggable="false">' +
          '<img class="fv-block" id="fv-block" data-testid="fv-block" src="' + VILLAGE.block + '" alt="奇怪的黑塊" draggable="false"></div>';
        var box = V.play.querySelector('.fv-cmp'), blk = V.play.querySelector('#fv-block'), stone = V.play.querySelector('.fv-stone');
        var drag = null, done = false, moved = false;
        function finish() {
          if (done) return; done = true;
          blk.style.transform = ''; box.classList.add('paired');
          V.say('');
          setTimeout(resolve, A.reduceMotion ? 200 : 1100);
        }
        function near() {
          var a = blk.getBoundingClientRect(), b = stone.getBoundingClientRect();
          return Math.hypot((a.x + a.width / 2) - (b.x + b.width / 2), (a.y + a.height / 2) - (b.y + b.height / 2)) < b.width * 0.9;
        }
        blk.addEventListener('pointerdown', function (e) {
          if (done) return;
          drag = { x: e.clientX, y: e.clientY }; moved = false;
          try { blk.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能點 */ }
          e.preventDefault();
        });
        blk.addEventListener('pointermove', function (e) {
          if (!drag || done) return;
          var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
          blk.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; blk.classList.add('drag');
        });
        function up() {
          if (!drag || done) return;
          drag = null;
          if (!moved || near()) { finish(); return; }   // 點一下（沒拖）也算：自己移過去
          blk.style.transform = '';
          V.say('再靠近石頭一點，放在它旁邊！');
        }
        blk.addEventListener('pointerup', up);
        blk.addEventListener('pointercancel', function () { drag = null; blk.style.transform = ''; });
      });
    }
    async function fireDongdong(child) {
      var me = WHO.me(child), V = villageStage();
      var narr = function (k, text, named) { return line(WHO.giant(k, named), text); };
      try {
        // 第一幕｜先入為主的誤會
        await sleep(A.reduceMotion ? 200 : 900);
        await talkSeq([line(WHO.lolo('Worried'), '那就是岩石巨怪……牠堆了好多好多石頭。'), line(me, '你為什麼要把石頭丟到農田裡呢？')   // 2026-11-30 家長：刪掉「該不會……是要拿去丟農田吧？」（和第 51 格重複）
       ]);
        V.pose('Sad');
        await talkSeq([narr('Sad', '（岩石巨怪轉過身，垂下頭，低低地「吼——」了一聲）'), line(WHO.lolo('Worried'), '哇！快躲起來！')]);
        V.shake(); V.inset('<img src="' + VILLAGE.fallen + '" alt="倒下的兩個農夫小石像" draggable="false">');
        await talkSeq([line({ who: '', img: '' }, '（嘩啦！躲進石縫時，撞倒了兩堆小石頭）')]);
        // 第二幕｜發現巨怪真正在做的事
        await talkSeq([line(me, '（小聲）牠……沒有追過來？')]);
        V.pose('Fix'); V.inset('<img src="' + VILLAGE.up + '" alt="扶正的兩個農夫小石像" draggable="false">');
        await talkSeq([narr('Fix', '（岩石巨怪慢慢走過去，小心地把倒下的石頭扶正）'), line(WHO.lolo('Happy'), '你看，那兩個小石像戴著草帽……好像米斯和魯莫！')]);
        V.inset(''); V.pose('Stack');
        await peekVillage(child, V);
        await talkSeq([line(WHO.lolo('Worried'), '牠不是在做武器……牠在堆一座村莊。'), line(me, '牠好像……很想跟大家住在一起。')]);
        // 第三幕｜回頭看證據
        await talkSeq([line(me, '等等，我想起米斯田裡撿到的黑塊！')]);
        await compareBlock(V);
        await talkSeq([line(WHO.lolo('Happy'), '牠的石頭都圓圓的、粗粗的……'), line(me, '可是黑塊的邊邊平平的，還會發亮。'), line(me, '難道，在農田裡丟怪石頭的並不是岩石巨怪？')]);
        V.play.innerHTML = '';
        // 第四幕｜重新詢問、親自道歉、取名
        for (;;) {
          var how = await talkSeq([line(me, '要怎麼問牠呢？', { choices: [{ label: '直接逼問：石頭是不是你丟的？說實話！', val: 'force' }, { label: '先關心牠，再溫柔地問問看', val: 'kind', primary: true }] })]);
          if (how === 'kind') break;
          await talkSeq([line(WHO.lolo('Worried'), '等等，我們剛剛就是這樣嚇到牠的……換個方式問吧。')]);
        }
        await talkSeq([line(WHO.lolo('Happy'), '嘿，我從來沒看過有誰能把村子排得這麼可愛！'), line(WHO.lolo('Happy'), '你一定很喜歡這個村子……田裡的怪石頭，是你丟的嗎？')]);
        // 2026-11-30 家長：旁白「搖搖頭，把石頭和黑塊放在一起」出來之後，比較圖才出現，放在畫面中央（不要和咚咚疊在一起）
        V.pose('Shake');
        var cmpTalk = talkSeq([narr('Shake', '（岩石巨怪搖搖頭，把一顆自己的石頭和黑塊放在一起，比給你們看）'), line(me, '真的不一樣耶！')]);
        await sleep(A.reduceMotion ? 100 : 700);
        V.inset('<span class="fv-pair" data-testid="fv-pair"><img src="' + VILLAGE.stone + '" alt="咚咚的石頭" draggable="false"><img src="' + VILLAGE.block + '" alt="奇怪的黑塊" draggable="false"></span>', 'center');
        await cmpTalk;
        V.inset('');   // 2026-11-30 家長：「真的不一樣耶！」之後比較圖消失
        await talkSeq([line(me, '對不起，我們聽信傳聞，沒先問清楚就誤會你了。'), line(WHO.lolo('Worried'), '我也對不起你。那你知道這些黑塊是從哪裡來的嗎？')]);
        V.pose('Lead');
        await talkSeq([narr('Lead', '（岩石巨怪指了指山路，轉身往上走：咚……咚……咚……）'), line(WHO.lolo('Happy'), '你走路會發出咚咚咚的聲音……我們可以叫你「咚咚」嗎？')]);
        V.pose('Nod');
        await talkSeq([narr('Nod', '（巨怪回頭，歪著頭，輕輕點了點頭）', true), line(me, '咚咚，謝謝你願意帶我們去找！')]);
      } finally { V.close(); }
      if (child.preview) return;
      store.setFireFlag(child.id, 'friend', true);
      fireDone(child, 'dongdong');
      if (A.announceAchievements) A.announceAchievements(child.id);
    }


    // ---------- 第 80 格三日篇章第 1 天：伊格尼和火箭 ＋ A 飛行夾爪 ＋ B 冷卻讀值（2026-12-01；台詞 docs/fire/BATCH4_STORYBOARD.md 家長定稿）----------
    var CORE_GAP = { x: 50, y: 38.9 };   // 基地場景（第 3 版）火箭外殼缺口的中心（畫面百分比）；2026-12-03 量圖對齊（洞約寬 10.6%、高 12.4%）
    function coreStage() {
      var el = document.createElement('div');
      el.className = 'fire-village fire-core'; el.id = 'fire-core'; el.setAttribute('aria-label', '秘密基地的火箭');
      el.innerHTML = '<div class="fv-box"><div class="fv-scene fc-scene" style="background-image:url(' + CORE.bg + ')">' +
        '<img class="fc-fit" id="fc-fit" src="' + VILLAGE.block + '" alt="" hidden draggable="false">' +
        '<img class="fc-dd" id="fc-dd" src="' + FIRE_NPC.ddLead + '" alt="咚咚" hidden draggable="false">' +
        '<img class="fc-igni" id="fc-igni" src="' + IGNI.annoyed + '" alt="發明家" draggable="false">' +
        '<div class="fc-close" id="fc-close" hidden><img src="' + IGNI.rage + '" alt="伊格尼的表情" draggable="false"></div>' +
        '<div class="fc-thermo" id="fc-thermo" hidden><div class="fc-bar"><i class="fc-mark" id="fc-mark"></i></div>' +
        '<div class="fc-lv"><button type="button" data-temp="10" data-testid="temp-10">10 暴怒</button><button type="button" data-temp="5" data-testid="temp-5">5 煩躁</button><button type="button" data-temp="1" data-testid="temp-1">1 平靜</button></div></div>' +
        '<div class="fv-play" id="fc-play"></div></div><p class="fv-say" id="fc-say" aria-live="polite"></p><div class="fc-pad" id="fc-pad"></div></div>';   // fc-pad：深呼吸泡泡、倒數放在場景下方（2026-12-01 家長）
      document.body.appendChild(el);
      var igni = el.querySelector('#fc-igni'), dd = el.querySelector('#fc-dd'), th = el.querySelector('#fc-thermo'), mark = el.querySelector('#fc-mark'), say = el.querySelector('#fc-say');
      var V = {
        el: el, play: el.querySelector('#fc-play'), pad: el.querySelector('#fc-pad'), temp: 10,
        igni: function (k) {
          if (igni.getAttribute('src') !== IGNI[k]) { igni.src = IGNI[k]; igni.classList.remove('bump'); void igni.offsetWidth; igni.classList.add('bump'); }
          var cimg = el.querySelector('#fc-close img'); if (cimg.getAttribute('src') !== IGNI[k]) cimg.src = IGNI[k];
        },
        dd: function (k) { dd.src = FIRE_NPC['dd' + k]; },
        ddLine: function (img) { if (DD_IMGS.indexOf(img) >= 0) { dd.src = img; dd.hidden = false; } else dd.hidden = true; },   // 2026-12-03 家長：咚咚輪到牠才出現
        say: function (t) { say.textContent = t || ''; },
        shake: function () { if (A.reduceMotion) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
        // 2026-12-01 家長：伊格尼太小看不清表情 → 情緒溫度計出現時，伊格尼改成半身大特寫放在畫面中間偏右
        thermo: function (on) { th.hidden = !on; el.querySelector('#fc-close').hidden = !on; el.classList.toggle('thermo-on', !!on); },
        /** 情緒溫度：10 暴怒（紅）→ 5 煩躁（黃）→ 1 平靜（綠）；伊格尼的表情跟著換（8 以上暴怒、4～7 煩躁、3 以下冷靜） */
        setTemp: function (t) {
          V.temp = t; mark.style.top = ((10 - t) / 9 * 100).toFixed(1) + '%';
          V.igni(t >= 7.5 ? 'rage' : t > 3.5 ? 'annoyed' : 'calm');
        },
        close: function () { el.remove(); }
      };
      V.setTemp(10); V.igni('annoyed');
      return V;
    }
    /** 觀察情緒溫度：點溫度計上的 10／5／1；點錯由洛洛溫和提示、再選一次 */
    function observeTemp(V, target, hints) {
      return new Promise(function (resolve) {
        V.say('👆 看看伊格尼的臉和身體，點左邊的溫度選選看！');
        V.el.classList.add('ask-temp');
        var busy = false, lv = V.el.querySelector('.fc-lv');
        lv.onclick = async function (e) {
          var b = e.target.closest('[data-temp]');
          if (!b || busy) return;
          var v = Number(b.getAttribute('data-temp'));
          if (v === target) { lv.onclick = null; V.el.classList.remove('ask-temp'); V.say(''); resolve(); return; }
          busy = true;
          await talkSeq([line(WHO.lolo('Worried'), hints[v])]);
          busy = false;
        };
      });
    }
    /** 一起深呼吸 n 次：按住泡泡＝吸氣（變大）、放開＝吐氣（變小）；溫度從 from 慢慢降到 to */
    function breathe(V, n, from, to) {
      return new Promise(function (resolve) {
        V.pad.innerHTML = '<button type="button" class="fc-bubble" id="fc-bubble" data-testid="fc-bubble" aria-label="按住吸氣，放開吐氣"><span>按住</span></button>';
        var b = V.pad.querySelector('#fc-bubble'), label = b.querySelector('span'), done = 0, t0 = 0;
        V.say('深呼吸 0 / ' + n + '：按住泡泡吸氣，放開吐氣');
        b.addEventListener('pointerdown', function (e) { e.preventDefault(); t0 = performance.now(); b.classList.add('in'); label.textContent = '吸氣……'; try { b.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能按 */ } });
        function up() {
          if (!t0) return;
          var held = performance.now() - t0; t0 = 0;
          b.classList.remove('in');
          if (held < 600) { label.textContent = '按久一點'; V.say('要按久一點，慢慢吸氣喔！'); return; }
          done++; label.textContent = '吐氣……';
          V.setTemp(from - (from - to) * done / n);
          V.say('深呼吸 ' + done + ' / ' + n + (done < n ? '：按住泡泡吸氣，放開吐氣' : '：做得很好！'));
          if (done >= n) { setTimeout(function () { V.pad.innerHTML = ''; V.say(''); resolve(); }, A.reduceMotion ? 100 : 700); }
          else setTimeout(function () { if (!b.classList.contains('in')) label.textContent = '按住'; }, 900);
        }
        b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      });
    }
    /** 一起從 10 倒數到 1：點一下出現 10，再點一次少 1（共 10 下）；溫度從 5 降到 1；數到 6、4、2 時「我」說一句鼓勵 */
    function countDown(child, V) {
      var CHEER = { 6: '慢慢來，我們陪著你。', 4: '你做得很好，再一下下就好。', 2: '肩膀放鬆，拳頭也鬆開來。' };
      return new Promise(function (resolve) {
        V.pad.innerHTML = '<button type="button" class="fc-count" id="fc-count" data-testid="fc-count">點我<br>開始數</button>';
        var b = V.pad.querySelector('#fc-count'), d = 11, busy = false;
        V.say('陪伊格尼一起從 10 慢慢倒數到 1');
        b.onclick = async function () {
          if (busy || d <= 1) return;
          d--; b.textContent = d; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
          V.setTemp(1 + (d - 1) * 4 / 9);   // 溫度 5 → 1
          if (CHEER[d]) { busy = true; await talkSeq([line(WHO.me(child), CHEER[d])]); busy = false; }
          if (d === 1) { setTimeout(function () { V.pad.innerHTML = ''; resolve(); }, A.reduceMotion ? 100 : 500); }
        };
      });
    }
    /** 第二段互動：把黑塊拖到火箭外殼發亮的缺口（點一下也行），「喀」一聲剛好吻合 */
    function fitBlock(V) {
      return new Promise(function (resolve) {
        V.say('把黑塊拖到火箭發亮的缺口！');
        // 2026-12-03 家長：黃框對準火箭的洞；黑塊改放在場景下方中間（原本在左下角不明顯）；黑塊和黃框一起閃，旁邊加箭頭指著洞
        V.play.innerHTML = '<i class="fc-gap" style="left:' + CORE_GAP.x + '%;top:' + CORE_GAP.y + '%"></i>' +
          '<i class="fc-arrow" aria-hidden="true" style="left:' + (CORE_GAP.x - 7.5) + '%;top:' + CORE_GAP.y + '%"></i>';
        V.pad.innerHTML = '<div class="fc-block-wrap"><span class="fc-up" aria-hidden="true">⬆</span>' +
          '<img class="fc-block" id="fc-block" data-testid="fc-block" src="' + VILLAGE.block + '" alt="奇怪的黑塊" draggable="false"></div>';
        var blk = V.pad.querySelector('#fc-block'), gap = V.play.querySelector('.fc-gap'), drag = null, moved = false, done = false;
        function finish() {
          if (done) return; done = true; drag = null;
          V.pad.innerHTML = ''; V.play.innerHTML = '';
          var fit = V.el.querySelector('#fc-fit'); fit.hidden = false; fit.classList.add('snap');
          V.say('喀！');
          setTimeout(function () { V.say(''); resolve(); }, A.reduceMotion ? 200 : 1000);
        }
        function near() {
          var a = blk.getBoundingClientRect(), g = gap.getBoundingClientRect();
          return Math.hypot((a.x + a.width / 2) - (g.x + g.width / 2), (a.y + a.height / 2) - (g.y + g.height / 2)) < Math.max(g.width * 1.4, 40);
        }
        blk.addEventListener('pointerdown', function (e) { if (done) return; drag = { x: e.clientX, y: e.clientY }; moved = false; try { blk.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能點 */ } e.preventDefault(); });
        blk.addEventListener('pointermove', function (e) {
          if (!drag || done) return;
          var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
          blk.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; blk.classList.add('drag');
        });
        blk.addEventListener('pointerup', function () {
          if (!drag || done) return; drag = null;
          if (!moved || near()) { finish(); return; }
          blk.style.transform = ''; blk.classList.remove('drag'); V.say('再靠近缺口一點！');
        });
        blk.addEventListener('pointercancel', function () { drag = null; blk.style.transform = ''; blk.classList.remove('drag'); });
      });
    }
    /**
     * A：飛行夾爪回收 8 塊碎片（不計時、不會失敗）。2026-12-01 家長：娃娃機改版（全螢幕、直式遠近田地）
     * 方向鍵（按住連續移動；也可以直接拖）移動地上的瞄準圈，飛行器跟著飄在上方 →「抓取」鋼索把夾爪放下去、夾住、拉上來 →
     * 移到裝載車的車斗上 →「放下」夾爪張開，碎片掉進車斗。碎片＝黑塊 4 塊＋火箭零件 4 種（都一樣大、只撒在紅土田地上）。
     * 伊格尼說明時顯示「對準廢料」「裝載車」兩個標籤；開始操作後只留「裝載車」。
     */
    var CLAW = {
      count: 8,
      kinds: ['black_block', 'black_block', 'black_block', 'black_block', 'part_plate', 'part_bracket', 'part_pipe', 'part_gear'],
      // 2026-12-01 家長：干擾物 1～3 個，其中 1 個是農作物（沿用第 30 格田間物件）；夾到會提示、放回田裡
      crop: 'broken_crop', stones: ['round_stone', 'dirt_clod', 'volcanic_rock'],
      field: [[5, 95, 41, 64], [5, 56, 64, 80]],   // 紅土田地範圍（避開右下角裝載車） [x0, x1, y0, y1]（%；背景 field_claw.webp）
      aim: [4, 96, 36, 95],                        // 瞄準圈可以去的範圍
      hover: 0.24,                                 // 飛行器在瞄準圈上方（畫面高度比例）
      reach: 0.075,                                // 抓得到的距離（畫面寬度比例）
      truck: { x: 80, y: 99, w: 36 },              // 裝載車：中心 x、底部 y、寬（%）；停在右下角小路
      bed: { x0: 36, x1: 92, y0: 8, y1: 48 }       // 車斗開口在車子圖裡的範圍（%）
    };
    /** 遠近大小（2026-12-01 家長）：越上面（越遠）越小，畫面下方 1 倍、田地最上緣約 0.65 倍；只用在碎片和瞄準圈 */
    function depthScale(y) { return Math.max(0.65, Math.min(1.05, 0.65 + (y - 40) / 40 * 0.35)); }
    /**
     * opts.drone（2026-12-03 第 5 批，每天的無人機遙控器）：黑塊 10 塊（每塊 10 分）、石頭類 5 個（0 分）、農作物 5 個（夾到扣 20 分，最低 0 分）；
     * 計時 3 分鐘；黑塊收完或時間到就結算。回傳分數（任務版不回傳）。
     */
    var DRONE_GAME = { blocks: 10, stones: 5, crops: 5, secs: 180, block: 10, crop: 20, pass: 30 };
    function clawGame(child, opts) {
      var drone = !!(opts && opts.drone);
      var pieces = [], tries = 0, kinds = CLAW.kinds.slice(), stones = CLAW.stones.slice().sort(function () { return Math.random() - .5; });
      var need = drone ? DRONE_GAME.blocks : CLAW.count, gap = drone ? 9.5 : 13, size = drone ? 9 : 11, score = 0;
      if (drone) {
        kinds = [];
        for (var d0 = 0; d0 < DRONE_GAME.blocks; d0++) kinds.push('black_block');
        for (var d1 = 0; d1 < DRONE_GAME.stones; d1++) kinds.push(CLAW.stones[d1 % CLAW.stones.length]);
        for (var d2 = 0; d2 < DRONE_GAME.crops; d2++) kinds.push(CLAW.crop);
      } else {
        kinds.push(CLAW.crop);
        for (var b0 = Math.floor(Math.random() * 3); b0 > 0; b0--) kinds.push(stones.pop());   // 干擾物共 1～3 個
      }
      for (var i = kinds.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t0 = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t0; }
      var area = CLAW.field.map(function (r) { return (r[1] - r[0]) * (r[3] - r[2]); }), total = area[0] + area[1];
      for (var att = 0; att < 30 && pieces.length < kinds.length; att++) {   // 無人機版東西多：放不下就整盤重來
        pieces = []; tries = 0;
        while (pieces.length < kinds.length && tries++ < 4000) {
        var r = CLAW.field[Math.random() * total < area[0] ? 0 : 1], x = r[0] + Math.random() * (r[1] - r[0]), y = r[2] + Math.random() * (r[3] - r[2]);
        if (pieces.every(function (q) { return Math.hypot(q.x - x, (q.y - y) * 0.8) > gap; })) pieces.push({ x: x, y: y, kind: kinds[pieces.length], bad: kinds[pieces.length] === CLAW.crop ? 'crop' : CLAW.stones.indexOf(kinds[pieces.length]) >= 0 ? 'stone' : '', rot: Math.round(Math.random() * 50 - 25), got: false });
        }
      }
      function headText() { return drone ? '⭐ ' + score + ' 分・⏱ ' + Math.floor(secs / 60) + ':' + ('0' + secs % 60).slice(-2) : '回收 ' + got + ' / ' + CLAW.count; }
      var secs = window.__cgpDroneSecs || DRONE_GAME.secs;
      var el = document.createElement('div');
      el.className = 'fire-claw'; el.id = 'fire-claw'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', drone ? '無人機回收垃圾' : '飛行夾爪回收碎片');
      if (drone) el.classList.add('drone');
      el.innerHTML = '<div class="fcw-head"><b>' + (drone ? '🚁 無人機回收垃圾' : '🚁 飛行夾爪回收碎片') + '</b><span class="fcw-count" id="fcl-count" data-testid="fcl-count">' + (drone ? '⭐ 0 分' : '回收 0 / ' + CLAW.count) + '</span></div>' +
        '<div class="fcw-stage" id="fcw-stage" data-testid="fcl-art"><img class="fcw-bg" src="' + CORE.clawBg + '" alt="" draggable="false">' +
        pieces.map(function (q, k) { return '<img class="fcw-piece" data-k="' + k + '" data-testid="fcl-piece"' + (q.bad ? ' data-bad="' + q.bad + '"' : '') + ' src="' + I + q.kind + '.webp" alt="" draggable="false" style="left:' + q.x.toFixed(1) + '%;top:' + q.y.toFixed(1) + '%;width:' + (size * depthScale(q.y)).toFixed(1) + '%;--rot:' + q.rot + 'deg">'; }).join('') +
        '<div class="fcw-truck" style="left:' + CLAW.truck.x + '%;top:' + CLAW.truck.y + '%;width:' + CLAW.truck.w + '%"><img src="' + CORE.cart + '" alt="裝載車" draggable="false">' +
        '<span class="fcw-bed" id="fcl-bed" data-testid="fcl-bed" style="left:' + CLAW.bed.x0 + '%;top:' + CLAW.bed.y0 + '%;width:' + (CLAW.bed.x1 - CLAW.bed.x0) + '%;height:' + (CLAW.bed.y1 - CLAW.bed.y0) + '%"></span>' +
        '<span class="fcw-pile" id="fcl-pile" style="left:' + CLAW.bed.x0 + '%;top:' + CLAW.bed.y0 + '%;width:' + (CLAW.bed.x1 - CLAW.bed.x0) + '%;height:' + (CLAW.bed.y1 - CLAW.bed.y0) + '%"></span>' +
        '<span class="fcw-tag truck">裝載車</span></div>' +
        '<i class="fcw-beam" id="fcw-beam"></i><i class="fcw-aim" id="fcl-aim" data-testid="fcl-aim"><span class="fcw-tag aimtag" id="fcw-aimtag">對準廢料</span></i>' +
        '<i class="fcw-cable" id="fcw-cable"></i><span class="fcw-claw" id="fcw-claw"><img class="fcw-held" id="fcw-held" alt="" hidden draggable="false"><img class="fcw-clawimg" id="fcw-clawimg" src="' + CORE.clawOpen + '" alt="" draggable="false"></span>' +
        '<img class="fcw-body" id="fcl-drone" data-testid="fcl-drone" src="' + CORE.body + '" alt="飛行夾爪" draggable="false"></div>' +
        '<p class="fcw-say" id="fcl-say" aria-live="polite">用方向鍵移動夾爪，對準廢料！</p>' +
        '<div class="fcw-ctrl"><div class="fcl-pad"><button type="button" data-mv="0,-1" class="up" aria-label="往前">▲</button><button type="button" data-mv="-1,0" class="lf" aria-label="往左">◀</button>' +
        '<button type="button" data-mv="1,0" class="rt" aria-label="往右">▶</button><button type="button" data-mv="0,1" class="dn" aria-label="往後">▼</button></div>' +
        '<div class="fcw-btns"><button type="button" class="fcw-grab" id="fcl-grab" data-testid="fcl-grab">🦾 抓取</button><button type="button" class="fcw-drop" id="fcl-drop" data-testid="fcl-drop" disabled>📦 放下</button></div></div>';
      document.body.appendChild(el);
      var stage = el.querySelector('#fcw-stage'), aim = el.querySelector('#fcl-aim'), beam = el.querySelector('#fcw-beam'), body = el.querySelector('#fcl-drone'), cable = el.querySelector('#fcw-cable');
      var claw = el.querySelector('#fcw-claw'), clawImg = el.querySelector('#fcw-clawimg'), held = el.querySelector('#fcw-held'), pile = el.querySelector('#fcl-pile'), bed = el.querySelector('#fcl-bed');
      var say = el.querySelector('#fcl-say'), grab = el.querySelector('#fcl-grab'), drop = el.querySelector('#fcl-drop'), cnt = el.querySelector('#fcl-count');
      var tx = 50, ty = 58, drop0 = 0, holding = -1, got = 0, busy = false, over = false, tick = 0, finishGame = null;
      /** 依瞄準圈位置排好飛行器、鋼索、夾爪（drop0＝夾爪往下伸了多少，0～1） */
      function place() {
        tx = Math.max(CLAW.aim[0], Math.min(CLAW.aim[1], tx)); ty = Math.max(CLAW.aim[2], Math.min(CLAW.aim[3], ty));
        var W = stage.clientWidth, H = stage.clientHeight, ax = tx / 100 * W, ay = ty / 100 * H, dy = ay - CLAW.hover * H;
        var clawH = claw.offsetHeight || W * 0.15, top = dy + (ay - clawH * 0.7 - dy) * drop0;   // 伸到底時，夾爪的爪尖剛好在瞄準圈
        aim.style.left = ax + 'px'; aim.style.top = ay + 'px'; aim.style.width = (13 * depthScale(ty)) + '%';
        body.style.left = ax + 'px'; body.style.top = dy + 'px';
        cable.style.left = ax + 'px'; cable.style.top = dy + 'px'; cable.style.height = Math.max(0, top - dy) + 'px';
        claw.style.left = ax + 'px'; claw.style.top = top + 'px';
        beam.style.left = ax + 'px'; beam.style.top = (dy + clawH * 0.5) + 'px'; beam.style.height = Math.max(0, ay - dy - clawH * 0.5) + 'px';
      }
      place();
      window.addEventListener('resize', place);
      function animDrop(to, ms) {
        return new Promise(function (res) {
          if (A.reduceMotion) { drop0 = to; place(); res(); return; }
          var from = drop0, t0 = performance.now();
          (function f(now) { var k = Math.min(1, (now - t0) / ms); drop0 = from + (to - from) * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2); place(); if (k < 1) requestAnimationFrame(f); else res(); })(t0);
        });
      }
      function hold(k) {   // 夾爪抓著 k（黑塊用抓住黑塊的圖；其他零件、干擾物：夾爪收窄、東西夾在爪尖）
        if (k < 0) { clawImg.src = CORE.clawOpen; claw.classList.remove('shut', 'part'); held.hidden = true; return; }
        if (pieces[k].kind === 'black_block') { clawImg.src = CORE.clawShut; claw.classList.add('shut'); }
        else { clawImg.src = CORE.clawOpen; claw.classList.add('part'); held.src = I + pieces[k].kind + '.webp'; held.hidden = false; }
      }
      function overBed() {
        var r = bed.getBoundingClientRect(), a = aim.getBoundingClientRect(), px = a.x + a.width / 2, py = a.y + a.height / 2;
        return px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;
      }
      function sync() { grab.disabled = over || busy || holding >= 0; drop.disabled = over || busy || holding < 0; }
      return new Promise(function (resolve) {
        (async function () {
          // 伊格尼說明玩法（兩個標籤都顯示）
          el.classList.add('teach');
          busy = true; sync();
          if (drone) await talkSeq([line(WHO.igni('calm', true), '今天也拜託你了！小心別碰到作物喔！')]);   // 2026-12-02 家長：常態版開場一句
          else await talkSeq([line(WHO.igni('calm', true), '看到地上的圈圈了嗎？用方向鍵把它移到廢料上，按「抓取」。'),
            line(WHO.igni('calm', true), '抓起來以後，移到裝載車的車斗上，按「放下」就好了！')]);
          el.classList.remove('teach');   // 開始操作：只留「裝載車」
          busy = false; sync();
          if (drone) {   // 3 分鐘倒數
            cnt.textContent = headText(); say.textContent = '黑塊 1 塊 10 分，30 分就過關！';
            tick = setInterval(function () { secs = Math.max(0, secs - 1); cnt.textContent = headText(); if (secs <= 10) cnt.classList.add('hurry'); if (!secs) finishGame('time'); }, 1000);
          }
        })();
        /** 無人機版結算畫面：分數、獎勵（30 分以上 ⭐5＋無人機載我 ×2；10～20 分 ⭐1；0 分沒有） */
        finishGame = function (why) {
          if (over) return; over = true; clearInterval(tick); sync();
          var pass = score >= DRONE_GAME.pass, prize = pass ? '⭐ 5 能量星星＋🚁 無人機載我 ×2' : score > 0 ? '⭐ 1 能量星星' : '這次沒有星星，明天再加油！';
          say.textContent = why === 'time' ? '⏱️ 時間到！' : '🎉 10 塊黑塊都回收了！';
          el.querySelector('.fcw-ctrl').innerHTML = '<div class="fcw-result" data-testid="drone-result"><b>' + (pass ? '過關！' : '再接再厲！') + ' ' + score + ' 分</b><small>' + prize + '</small>' +
            '<button type="button" class="btn primary block" id="fcl-done" data-testid="fcl-done">收下</button></div>';
          el.querySelector('#fcl-done').onclick = function () { window.removeEventListener('resize', place); el.remove(); resolve(score); };
        };
        var mv = null, timer = 0;
        function step() { if (!mv || busy) return; tx += mv[0] * 1.1; ty += mv[1] * 1.0; place(); }
        el.querySelectorAll('[data-mv]').forEach(function (b) {
          b.addEventListener('pointerdown', function (e) { e.preventDefault(); mv = b.getAttribute('data-mv').split(',').map(Number); step(); clearInterval(timer); timer = setInterval(step, 35); });
          function stop() { mv = null; clearInterval(timer); }
          b.addEventListener('pointerup', stop); b.addEventListener('pointerleave', stop); b.addEventListener('pointercancel', stop);
        });
        var drag = null;   // 也可以直接在田地上拖
        stage.addEventListener('pointerdown', function (e) {
          if (busy) return;
          var R = stage.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, tx: tx, ty: ty, w: R.width, h: R.height };
          try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能拖 */ }
        });
        stage.addEventListener('pointermove', function (e) { if (!drag || busy) return; tx = drag.tx + (e.clientX - drag.x) / drag.w * 100; ty = drag.ty + (e.clientY - drag.y) / drag.h * 100; place(); });
        stage.addEventListener('pointerup', function () { drag = null; });
        stage.addEventListener('pointercancel', function () { drag = null; });
        grab.onclick = async function () {
          if (over || busy || holding >= 0) return;
          busy = true; sync();
          var W = stage.clientWidth, H = stage.clientHeight, best = -1, bd = 1e9;
          pieces.forEach(function (q, k) { if (q.got) return; var d = Math.hypot((q.x - tx) / 100 * W, (q.y - ty) / 100 * H); if (d < bd) { bd = d; best = k; } });
          await animDrop(1, 650);   // 鋼索放下去
          if (best < 0 || bd > W * CLAW.reach * depthScale(pieces[best].y)) {   // 遠的碎片比較小，抓得到的距離也跟著縮
            claw.classList.add('miss'); await sleep(A.reduceMotion ? 50 : 250); claw.classList.remove('miss');
            await animDrop(0, 550);
            say.textContent = '沒夾到，再對準一點！';
          } else {
            var pel = stage.querySelector('.fcw-piece[data-k="' + best + '"]');
            pel.classList.add('got');
            hold(best);
            await sleep(A.reduceMotion ? 50 : 250);
            await animDrop(0, 650);   // 拉上來
            if (pieces[best].bad) {   // 干擾物：提示、放回田裡（任務版不扣分；無人機版夾到農作物扣 20 分）
              if (drone && pieces[best].bad === 'crop') { score = Math.max(0, score - DRONE_GAME.crop); cnt.textContent = headText(); cnt.classList.remove('minus'); void cnt.offsetWidth; cnt.classList.add('minus'); }
              say.textContent = pieces[best].bad === 'crop' ? (drone ? '🌱 碰到作物了！扣 ' + DRONE_GAME.crop + ' 分，輕輕放回去。' : '🌱 那是農作物！不能破壞農作物，輕輕放回去。') : (drone ? '🪨 這不是垃圾喔！放回去，找黑黑的黑塊。' : '🪨 這不是火箭碎片喔！放回去，再找找黑黑的零件。');
              await sleep(A.reduceMotion ? 200 : 900);
              await animDrop(1, 550); hold(-1); pel.classList.remove('got'); await animDrop(0, 450);
            } else {
              holding = best; pieces[best].got = true;
              say.textContent = '夾到了！移到裝載車的車斗上，按「放下」！';
            }
          }
          busy = false; sync();
        };
        drop.onclick = async function () {
          if (over || busy || holding < 0) return;
          if (!overBed()) { say.textContent = '要移到回收車的車斗上面再放喔！'; return; }
          busy = true; sync();
          var k = holding;
          await animDrop(0.45, 350);
          var fall = document.createElement('img'); fall.className = 'fcw-fall'; fall.src = I + pieces[k].kind + '.webp'; fall.alt = '';
          var cr = claw.getBoundingClientRect(), sr = stage.getBoundingClientRect();
          fall.style.left = (cr.x + cr.width / 2 - sr.x) + 'px'; fall.style.top = (cr.y + cr.height * 0.8 - sr.y) + 'px';
          stage.appendChild(fall); hold(-1);
          var br = bed.getBoundingClientRect();
          void fall.offsetWidth; fall.style.top = (br.y + br.height * 0.6 - sr.y) + 'px';
          await sleep(A.reduceMotion ? 60 : 420);
          fall.remove();
          var slot = got, cols = drone ? 5 : 4;   // 車斗裡一格一格排好（任務版 4 × 2、無人機版 5 × 2）
          pile.insertAdjacentHTML('beforeend', '<img src="' + I + pieces[k].kind + '.webp" alt="" draggable="false" style="left:' + (drone ? 12 + (slot % cols) * 19 : 16 + (slot % cols) * 22) + '%;top:' + (38 + Math.floor(slot / cols) * 30) + '%">');
          holding = -1; got++;
          if (drone && !over) score += DRONE_GAME.block;
          cnt.textContent = headText();
          await animDrop(0, 300);
          busy = false; sync();
          if (drone) { if (got >= need) finishGame('all'); else if (!over) say.textContent = '+10 分！' + (score >= DRONE_GAME.pass ? '已經過關了，繼續加油！' : '還差 ' + (DRONE_GAME.pass - score) + ' 分過關。'); return; }
          if (got < CLAW.count) { say.textContent = '放進車斗了！還有 ' + (CLAW.count - got) + ' 塊。'; return; }
          say.textContent = '8 塊碎片都回收了！';
          el.querySelector('.fcw-ctrl').innerHTML = '<button type="button" class="btn primary block" id="fcl-done" data-testid="fcl-done">🎉 全部回收了！</button>';
          el.querySelector('#fcl-done').onclick = function () { window.removeEventListener('resize', place); el.remove(); resolve(); };
        };
      });
    }
    /** B：緊急停機（程式畫的溫度錶＋紅色按鈕）；按下後指針從黃色慢慢回到綠色 */
    function emergencyStop(V) {
      return new Promise(function (resolve) {
        V.say('按下紅色的「緊急停機」！');
        V.play.innerHTML = '<div class="fc-panel"><div class="fc-gauge"><i class="fc-needle" id="fc-needle"></i></div>' +
          '<button type="button" class="fc-stop" id="fc-stop" data-testid="fc-stop">緊急<br>停機</button></div>';
        var stop = V.play.querySelector('#fc-stop'), needle = V.play.querySelector('#fc-needle');
        stop.onclick = function () {
          stop.disabled = true; stop.classList.add('pressed');
          needle.classList.add('cool');
          V.say('溫度慢慢降下來了……');
          setTimeout(function () { V.play.innerHTML = ''; V.say(''); resolve(); }, A.reduceMotion ? 300 : 1900);
        };
      });
    }
    async function fireDay1(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var V = coreStage();
      function talkSeq(arr) { return A.talkSeq(arr.map(function (L) { return Object.assign({}, L, { onShow: function () { V.ddLine(L.img); } }); })); }   // 咚咚輪到牠才出現
      var step = (p.fire && p.fire.d1) || 0;
      function setStep(n) { step = n; if (!child.preview) store.setFireFlag(child.id, 'd1', n); }
      try {
        if (step > 0) { V.igni('calm'); V.dd('Nod'); toast('接著上次的地方繼續', 'pos'); await sleep(A.reduceMotion ? 100 : 600); }
        if (step === 0) {
          // 第一段｜發現伊格尼
          await sleep(A.reduceMotion ? 200 : 900);
          await talkSeq([line(WHO.giant('Lead', true), '（咚咚停下腳步，指著前面一間發亮的大房間）'), line(lolo('Worried'), '好大的房間……中間那是什麼？'), line(me, '是一枚火箭！那裡有人！'),
            line(ig('annoyed'), '又失敗了！怎麼又冒黑煙了！'), line(ig('annoyed'), '誰？你們怎麼進來的？不要碰我的火箭！'),
            line(lolo('Happy'), '我們不是來搗亂的，我們在找這些黑塊是從哪裡來的。'), line(ig('annoyed'), '我沒空！這枚火箭要飛去火星的，我就快成功了！'),
            line(ig('annoyed'), '可惡！這塊外殼怎麼都裝不上去！')]);
          V.shake();
          await talkSeq([narr('（伊格尼氣得用力敲打火箭）')]);
          // 第二段｜證據對上了
          await talkSeq([line(me, '等一下，請你看看這些黑塊。')]);
          await fitBlock(V);
          if (!child.preview) { store.setFireFlag(child.id, 'block', false); toast('⬛ 黑塊還給伊格尼了', 'pos'); }
          await talkSeq([narr('（黑塊平平的邊，剛好和火箭外殼的缺口一樣）'), line(ig('annoyed'), '等等！這是我火箭的零件！你們怎麼會有？'),
            line(lolo('Happy'), '這些是我們在山下的農田裡撿到的。'), line(ig('annoyed'), '快還給我！一定是發射實驗失敗的時候噴飛的！'),
            line(me, '可以還你。可是好多零件噴到米斯的田裡，作物都被砸壞了。'), line(me, '我們得先幫他把田裡收拾乾淨才行。')]);
          V.igni('sorry');
          await talkSeq([line(ig('sorry'), '怎麼會……我只想著讓火箭飛起來，從來沒想過山下會怎樣。')]);
          V.igni('rage'); V.shake();
          await talkSeq([line(ig('rage'), '可是……我就快成功了！現在不能停！啊啊啊！'), narr('（伊格尼一直跺腳，雙手緊緊握拳，氣得滿臉通紅）')]);
          // 第三段｜先停下來、冷靜：情緒溫度計
          V.dd('Shake'); V.thermo(true); V.setTemp(10);
          await talkSeq([line(lolo('Worried'), '仔細看看伊格尼的臉和身體，他現在的情緒溫度是幾度呢？')]);
          await observeTemp(V, 10, { 5: '再看看喔，他一直跺腳、握緊拳頭，比煩躁還要生氣！', 1: '他看起來平靜嗎？看看他的拳頭和腳。' });
          await talkSeq([line(me, '是 10 度，他現在暴怒了！'), line(lolo('Worried'), '那我們要先幫他冷靜下來。')]);
          for (;;) {
            var c1 = await talkSeq([line(lolo('Worried'), '伊格尼又急又氣，你要怎麼幫他？', { choices: [{ label: '陪他一起深呼吸 5 次', val: 'breath', primary: true }, { label: '大聲叫他停下來！', val: 'shout' }, { label: '不理他，自己走掉', val: 'leave' }] })]);
            if (c1 === 'breath') break;
            await talkSeq([line(lolo('Worried'), c1 === 'shout' ? '大聲吼他，他會更急喔……' : '他現在需要有人陪他……')]);
          }
          await talkSeq([line(me, '我們先一起深呼吸好不好？吸氣……吐氣……')]);
          await breathe(V, 5, 10, 5);   // 2026-12-01 家長：深呼吸完溫度剛好在「5 煩躁」，孩子才對得上
          await talkSeq([line(ig('annoyed'), '我……我不甘心，我明明快成功了，可是……'), line(lolo('Happy'), '再看看伊格尼，他現在的情緒溫度是幾度呢？')]);
          await observeTemp(V, 5, { 10: '他沒有跺腳了，臉也沒那麼紅，比暴怒好一點喔！', 1: '他還嘟著嘴、皺著眉……還沒有完全平靜喔。' });
          await talkSeq([line(me, '是 5 度，他現在很煩躁。'), line(lolo('Happy'), '比剛剛好多了，我們再幫他一下。')]);
          for (;;) {
            var c2 = await talkSeq([line(lolo('Worried'), '伊格尼的臉沒有剛剛那麼紅了，可是表情還是很煩躁，接下來怎麼辦呢？', { choices: [{ label: '大聲叫他停下來！', val: 'shout' }, { label: '先聊聊他的火箭，讓他緩和下來', val: 'rocket', primary: true }] })]);
            if (c2 === 'rocket') break;
            await talkSeq([line(lolo('Worried'), '大聲吼他，他又會暴躁起來喔……')]);
          }
          await talkSeq([line(me, '想讓火箭飛上天，真是了不起的夢想！'), line(me, '你剛剛深呼吸過了，可是呼吸還是好快……'), line(me, '我們再一起慢慢數數字，緩和下來吧。')]);
          await countDown(child, V);
          await talkSeq([line(lolo('Happy'), '數到 1 了！現在伊格尼的情緒溫度是幾度呢？')]);
          await observeTemp(V, 1, { 10: '他還在跺腳生氣嗎？再看看他的臉。', 5: '他的眉頭鬆開了，還在微笑呢……比煩躁更平靜喔！' });
          await talkSeq([line(me, '你冷靜下來了，太好了！')]);
          V.thermo(false); V.dd('Lead');
          await talkSeq([line(ig('calm'), '呼……我好像比較冷靜了……謝謝你。'), line(ig('calm', true), '我叫伊格尼。抱歉，我剛剛太急了。'),
            line(me, '伊格尼，我也想幫你讓火箭飛上天。'), line(me, '可是在那之前，能先幫忙把田裡的零件清乾淨嗎？'),
            line(ig('calm', true), '好，我先停止測試，不能再讓零件飛下山了。')]);
          V.el.classList.add('lights-off');
          await talkSeq([narr('（伊格尼按下紅色按鈕，火箭的燈一個一個暗下來）'), line(lolo('Happy'), '伊格尼，謝謝你願意顧慮大家的安全。'),
            line(lolo('Worried'), '村民都以為是咚咚把零件丟進田裡的……'), line(lolo('Happy'), '謝謝你願意承認，也願意負責。')]);
          V.igni('sorry');
          await talkSeq([line(ig('sorry', true), '對不起，咚咚。是我害你被誤會了。')]);
          V.dd('Nod');
          await talkSeq([line(WHO.giant('Nod', true), '（咚咚看著伊格尼，慢慢點了點頭）')]);
          V.igni('calm');
          await talkSeq([line(ig('calm', true), '我要先把田裡的碎片清乾淨，再下山跟大家道歉。火箭的事之後再說。')]);
          setStep(1);
        }
        if (step === 1) {
          // A｜飛行夾爪回收農田碎片
          V.igni('calm');
          await talkSeq([line(ig('calm', true), '這是我做的飛行夾爪，可以飛到田裡，把碎片一塊一塊夾回來。'), line(lolo('Happy'), '夾的時候要小心，別再傷到米斯的作物囉！'),
            line(ig('calm', true), '好。可以請你幫我操作嗎？')]);
          await clawGame(child);
          V.igni('sorry');
          await talkSeq([line(ig('sorry', true), '8 塊都撿回來了……可是田裡被砸壞的作物，還沒辦法恢復。'), line(me, '那我們一步一步來，先把能做的事做好！')]);
          setStep(2);
        }
        if (step === 2) {
          // B｜看似平穩的冷卻讀值（不能暗示後面會出事）
          V.el.classList.add('lights-off'); V.igni('annoyed');
          await talkSeq([line(ig('annoyed', true), '咦，冷卻系統的溫度有一點高。')]);
          V.igni('calm');
          await talkSeq([line(ig('calm', true), '安全第一。先按下緊急停機，再仔細看看。')]);
          await emergencyStop(V);
          await talkSeq([line(ig('calm', true), '好，溫度回到正常了，我會一直盯著它。'), line(lolo('Happy'), '飛行夾爪還能動嗎？'), line(ig('calm', true), '可以，它用的是自己的電池，跟火箭沒關係。')]);
          setStep(3);
        }
        // 第 1 天收尾（在基地；礦車當天不發車）
        V.el.classList.add('lights-off'); V.igni('calm');
        await talkSeq([narr('（伊格尼把要帶下山的資料，一張一張收進背包）'), line(lolo('Happy'), '你真的願意自己去跟村民說清楚嗎？'),
          line(ig('calm', true), '是我造成的，我應該親自面對。'), line(ig('calm', true), '明天我們搭隧道快車下山吧。')]);
        await new Promise(function (r) {
          V.play.innerHTML = '<div class="fc-card" data-testid="fire-day1-card"><h2>⭐ 第 1 天完成！</h2><p>+' + GAME.STORY_STARS + ' 能量星星</p><p class="muted small">' + (store.fire80OneDay(child.id) ? '接著搭火山隧道快車下山！' : '下次出發：搭火山隧道快車下山') + '</p>' +
            '<button type="button" class="btn primary block" id="fc-day-ok">好！</button></div>';
          V.play.querySelector('#fc-day-ok').onclick = r;
        });
      } finally { V.close(); }
      if (child.preview) return;
      var first = store.finishFireDay1(child.id);
      if (first) toast('⭐ 完成「' + GAME.STORIES.igniDay1.name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      if (!store.fire80OneDay(child.id)) toast('🚙 今天的劇情冒險完成了！下次出發搭火山隧道快車下山', 'pos');
    }
    /* ================= 2026-12-03 第 5 批：第 2、3 天 ================= */
    /**
     * 2026-12-03 家長：伊格尼（右邊）、奧提斯爺爺（左邊）只有輪到他們說話時才站在場景上，其他人說話、旁白時收起來。
     * 2026-12-03 家長：第 3 天基地的咚咚也一樣，輪到牠（旁白配咚咚的頭像）才出現。
     */
    var IGNI_IMGS = Object.keys(IGNI).map(function (k) { return IGNI[k]; });
    var DD_IMGS = ['ddStack', 'ddSad', 'ddFix', 'ddShake', 'ddNod', 'ddLead'].map(function (k) { return FIRE_NPC[k]; });
    function standTalk(V, arr) {
      return talkSeq(arr.map(function (L) {
        return Object.assign({}, L, { onShow: function () {
          V.right(IGNI_IMGS.indexOf(L.img) >= 0 ? L.img : null);
          V.left(L.img === B5.otisTalk || L.img === B5.otisSmile || DD_IMGS.indexOf(L.img) >= 0 ? L.img : null);   // 左邊：奧提斯、咚咚
        } });
      }));
    }
    /** 第 2、3 天的場景舞台：背景可以淡入換圖、左右各站一個角色、互動層、場景下方的按鈕區 */
    function sceneStage(bg, label) {
      var el = document.createElement('div');
      el.className = 'fire-village fire-s5'; el.id = 'fire-s5'; el.setAttribute('aria-label', label || '第 80 格的故事');
      el.innerHTML = '<div class="fv-box"><div class="fv-scene fs5-scene" id="fs5-scene" style="background-image:url(' + bg + ')">' +
        '<img class="fs5-fade" id="fs5-fade" alt="" draggable="false">' +
        '<img class="fs5-left" id="fs5-left" alt="" hidden draggable="false"><img class="fs5-right" id="fs5-right" alt="" hidden draggable="false">' +
        '<i class="fs5-flash" id="fs5-flash"></i><div class="fv-play" id="fs5-play"></div></div>' +
        '<p class="fv-say" id="fs5-say" aria-live="polite"></p><div class="fc-pad fs5-pad" id="fs5-pad"></div></div>';
      document.body.appendChild(el);
      var scene = el.querySelector('#fs5-scene'), fade = el.querySelector('#fs5-fade'), say = el.querySelector('#fs5-say');
      function stand(sel, src) {
        var im = el.querySelector(sel);
        if (!src) { im.hidden = true; return; }
        if (im.getAttribute('src') !== src) { im.src = src; im.classList.remove('bump'); void im.offsetWidth; im.classList.add('bump'); }
        im.hidden = false;
      }
      var V = {
        el: el, play: el.querySelector('#fs5-play'), pad: el.querySelector('#fs5-pad'), bgSrc: bg,
        say: function (t) { say.textContent = t || ''; },
        left: function (src) { stand('#fs5-left', src); },
        right: function (src) { stand('#fs5-right', src); },
        /** 換背景：fadeMs＞0 淡入（祖傳石門亮起來用慢的） */
        bg: function (src, fadeMs) {
          V.bgSrc = src; el.setAttribute('data-bg', src.replace(/^.*\/|\.webp$/g, ''));
          if (!fadeMs || A.reduceMotion) { scene.style.backgroundImage = 'url(' + src + ')'; return Promise.resolve(); }
          return new Promise(function (res) {
            fade.style.transition = 'none'; fade.style.opacity = '0'; fade.src = src; void fade.offsetWidth;
            fade.style.transition = 'opacity ' + fadeMs + 'ms ease-in-out'; fade.style.opacity = '1';
            setTimeout(function () { scene.style.backgroundImage = 'url(' + src + ')'; fade.style.transition = 'none'; fade.style.opacity = '0'; res(); }, fadeMs + 30);
          });
        },
        shake: function () { if (A.reduceMotion) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
        flash: function () { var f = el.querySelector('#fs5-flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
        close: function () { el.remove(); }
      };
      el.setAttribute('data-bg', bg.replace(/^.*\/|\.webp$/g, ''));
      return V;
    }
    /** 舞台上的卡片（每天開頭的接續提示、結束卡片）：按按鈕才繼續 */
    function stageCard(V, html, btn, testid) {
      return new Promise(function (r) {
        V.play.innerHTML = '<div class="fc-card" data-testid="' + testid + '">' + html + '<button type="button" class="btn primary block" id="fs5-card-ok">' + btn + '</button></div>';
        V.play.querySelector('#fs5-card-ok').onclick = function () { V.play.innerHTML = ''; r(); };
      });
    }
    /** 場景下方的大按鈕（例如「坐上隧道快車」） */
    function padButton(V, label, testid) {
      return new Promise(function (r) {
        V.pad.innerHTML = '<button type="button" class="btn primary block fs5-go" data-testid="' + testid + '">' + label + '</button>';
        V.pad.querySelector('button').onclick = function () { V.pad.innerHTML = ''; r(); };
      });
    }
    /** C：主線任務版火山隧道快車（只有星星、沒有寶箱；中途離開可以再搭一次；手機不支援 3D 就直接到村莊） */
    async function storyTunnel(V) {
      if (window.__cgpStoryTunnel) return window.__cgpStoryTunnel;   // 自動測試：不開 3D 畫面
      for (;;) {
        if (!window.CGPTunnel) return { result: 'error', stars: 0 };
        V.el.hidden = true; document.body.classList.add('mg-open');
        var res;
        try { res = await window.CGPTunnel.open({ mode: 'story', sound: A.soundOn ? A.soundOn() : true }); }
        finally { V.el.hidden = false; document.body.classList.remove('mg-open'); }
        if (res.result !== 'quit') return res;
        var again = await talkSeq([line(WHO.lolo('Worried'), '快車停下來了……要再搭一次嗎？', { choices: [{ label: '再搭一次！', val: 'go', primary: true }, { label: '先休息，下次再搭', val: 'rest' }] })]);
        if (again !== 'go') return null;
      }
    }
    /** E：伊格尼手上的監控螢幕，基地的管線圖；找出閃紅光的那一段（點錯：這段是綠色的，很正常） */
    var PIPES = ['M16 40 H112 V92', 'M112 92 H206', 'M206 92 V150 H300', 'M60 40 V150 H150', 'M150 150 V118 H248 V40', 'M248 40 H304'];
    function pipeMonitor(V) {
      return new Promise(function (resolve) {
        var bad = Math.floor(Math.random() * PIPES.length);
        V.say('👆 監控螢幕上，找出閃紅光的那一段管子！');
        V.play.innerHTML = '<div class="fs5-monitor" data-testid="fs5-monitor"><b>基地冷卻管線</b><svg viewBox="0 0 320 180" aria-label="基地管線圖">' +
          '<rect x="6" y="26" width="308" height="140" rx="10" class="fs5-room"></rect><rect x="168" y="104" width="120" height="58" rx="8" class="fs5-dark"></rect>' +
          PIPES.map(function (d, i) { return '<path d="' + d + '" class="fs5-pipe' + (i === bad ? ' bad' : '') + '" data-pipe="' + i + '" data-testid="fs5-pipe"' + (i === bad ? ' data-bad="1"' : '') + '></path>'; }).join('') +
          '</svg></div>';
        var busy = false;
        V.play.querySelector('svg').addEventListener('click', function (e) {
          var pth = e.target.closest('[data-pipe]');
          if (!pth || busy) return;
          if (Number(pth.getAttribute('data-pipe')) !== bad) { V.say('這段是綠色的，很正常。再找找看！'); pth.classList.remove('ok'); pth.classList.add('ok'); return; }
          busy = true; pth.classList.add('found');
          V.say('找到了！就是這裡！');
          setTimeout(function () { V.play.innerHTML = ''; V.say(''); resolve(); }, A.reduceMotion ? 200 : 1100);
        });
      });
    }
    /** 第 2 天：C 火山隧道快車 → D 廣場道歉、收下遙控器 → E 冷卻故障 → F 奧提斯和祖傳石門 */
    async function fireDay2(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni, mis = WHO.mis, rumo = WHO.rumo, otis = WHO.otis;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var step = (p.fire && p.fire.d2) || 0, oneDay = store.fire80OneDay(child.id);
      var V = sceneStage(step === 0 ? B5.garage : B5.plaza, '第 80 格第 2 天');
      function setStep(n) { step = n; if (!child.preview) store.setFireFlag(child.id, 'd2', n); }
      function talk(arr) { return standTalk(V, arr); }
      var stars = 0, left = false;
      try {
        if (step === 0 && !oneDay) await stageCard(V, '<h2>🚙 第 2 天</h2><p class="muted small">上次：伊格尼決定下山道歉。</p><p>今天：搭火山隧道快車下山！</p>', '出發', 'fire-day2-start');
        if (step > 0) { toast('接著上次的地方繼續', 'pos'); }
        if (step === 0) {
          // C｜火山隧道快車（主線任務版）
         
          await talk([line(ig('calm', true), '這條隧道是我挖來運材料的，可以直接通到山腳下。'), line(lolo('Worried'), '咚咚，你不一起去嗎？'),
            line(WHO.giant('Shake', true), '（咚咚搖搖頭，指了指基地裡堆著的材料）'), line(me, '咚咚要留下來整理材料，等我們回來吧！'),
            line(ig('sorry', true), '等一下見到大家……我好緊張。'), line(me, '別怕，我們會陪著你。')]);
          await padButton(V, '🚙 坐上隧道快車', 'fs5-ride');
          await talk([line(lolo('Happy'), '要出發囉——大家抓緊！')]);
          var ride = await storyTunnel(V);
          if (!ride) { left = true; return; }   // 先休息：下次從快車開始
          if (!child.preview) {
            stars = store.finishStoryTunnel(child.id, ride.result === 'error' ? 0 : ride.stars);
            if (stars) toast('🚙 火山隧道快車：+' + stars + ' 能量星星', 'pos');
          }
          setStep(1);
          await V.bg(B5.plaza);
          await talk([narr('（快車衝出隧道，眼前就是港口村）')]);
        }
        if (step === 1) {
          // D｜村莊廣場，伊格尼親自道歉
          await V.bg(B5.plaza);
          await talk([narr('（村民聽到快車的聲音，都圍到團結火堆旁）'), line(mis('Upset'), '你們怎麼跟一個不認識的人一起來？'), line(lolo('Happy'), '他叫伊格尼，他有很重要的事要跟大家說。'),
            line(ig('sorry', true), '大家好……黑煙、巨響和田裡的黑塊，都是我造成的。'), line(ig('sorry', true), '我在火山裡偷偷做火箭，試驗失敗時零件噴到田裡。'),
            line(ig('sorry', true), '我已經停止試驗，也先把田裡的碎片撿回來了。'), line(ig('sorry', true), '對不起。我不會再讓火箭發射實驗影響到別人了。'),
            line(ig('sorry', true), '我會繼續清理、修好田地，也會賠償大家。'), line(mis('Upset'), '我的田真的被砸壞了，還有好多事要處理。'),
            line(mis('Upset'), '你說對不起，不代表我就不生氣了。'), line(ig('sorry', true), '我知道。你可以生氣，我會用行動負責。')]);
          for (;;) {
            var c1 = await talk([line(lolo('Worried'), '要對米斯說什麼？', { choices: [{ label: '他都道歉了，你就原諒他嘛！', val: 'forgive' }, { label: '米斯，你的田被弄壞，一定很難過。', val: 'feel', primary: true }] })]);
            if (c1 === 'feel') break;
            await talk([line(lolo('Worried'), '等等，米斯的田真的受傷了，生氣是可以的。')]);
          }
          await talk([line(me, '米斯，你的田被弄壞，一定很難過。'), line(mis('Worried'), '……謝謝你懂。我需要一點時間。'),
            line(rumo('Sorry'), '原來黑塊是火箭的零件，不是岩石巨怪丟的……'), line(rumo('Sorry'), '我只看到牠的腳印，就跟大家說是牠丟的。'),
            line(lolo('Happy'), '牠叫咚咚，現在在基地幫忙整理材料。'), line(rumo('Sorry'), '那我一定要當面跟咚咚說對不起。')]);
         
          await talk([line(ig('calm', true), '我還想每天幫火島撿垃圾，當作補償。'), line(ig('calm', true), child.name + '，這是飛行夾爪的遙控器，送給你。'),
            line(ig('calm', true), '你在火島的時候，歡迎來陪我一起操作無人機！')]);
          await new Promise(function (r) {
            V.play.innerHTML = '<img class="fs5-remote" src="' + B5.remote + '" alt="無人機遙控器" draggable="false">';
            V.pad.innerHTML = '<button type="button" class="btn primary block fs5-go" data-testid="fs5-remote">🎮 收下遙控器</button>';
            V.pad.querySelector('button').onclick = function () { V.pad.innerHTML = ''; V.play.querySelector('.fs5-remote').classList.add('got'); r(); };
          });
          var gotRemote = child.preview ? true : store.giveDroneRemote(child.id);
          await sleep(A.reduceMotion ? 100 : 700); V.play.innerHTML = '';
          await talk([narr(gotRemote ? '（得到「無人機遙控器」！在火島每天可以用 1 次）' : '（遙控器已經在背包裡了，在火島每天可以用 1 次）')]);
          step = 2;
        }
        if (step === 2) {
          // E｜再度巨響！冷卻系統隱藏故障
          await V.bg(B5.plaza);
          await sleep(A.reduceMotion ? 100 : 500);
          V.shake(); V.flash();
          await V.bg(B5.smoke, 900);
          await talk([narr('（「轟——！！」一聲巨響，火山的黑煙突然變得好濃）'), line(mis('Upset'), '又來了！你不是說已經停了嗎？'), line(ig('annoyed', true), '火箭真的停了……我看一下基地的監控。')]);
          await pipeMonitor(V);
         
          await talk([line(ig('sorry', true), '糟了！冷卻管線藏在暗處的地方壞了，熱一直累積。')]);
         
          await talk([line(ig('calm', true), '我把能源閥關小了，可以先撐一陣子，但撐不了太久。')]);
         
          await talk([line(ig('sorry', true), '我一個人沒辦法完成……請大家幫幫我！'), line(mis('Upset'), '那是我們的島，當然要保護！'),
            line(mis('Worried'), '我會修水管，冷卻管線我應該幫得上忙。'), line(rumo('Sorry'), '我會綁繩子、固定支架！'),
            line(lolo('Worried'), '可是基地在好高的山上，這麼多人和東西要怎麼送上去？')]);
          setStep(3);
        }
        // F｜奧提斯和祖傳石門
        await V.bg(B5.smoke); V.right(null);
        await talk([narr('（大家你一言、我一語，人群後面傳來一個聲音）'), line(otis('Talk'), '……我有辦法。'), line(lolo('Happy'), '奧提斯爺爺！'), line(otis('Talk'), '跟我來。')]);
        await V.bg(B5.gateIdle, 700);
        await talk([narr('（奧提斯家的後院，立著一座古老的石頭拱門）'), line(otis('Talk'), '這是我家祖傳的石門，可以一下子把人送到很遠的地方。'),
          line(otis('Talk'), '我怕它被拿走、被弄壞，所以一直不敢讓人靠近。')]);
        for (;;) {
          var c2 = await talk([line(lolo('Worried'), '要怎麼跟奧提斯爺爺說？', { choices: [{ label: '太棒了！快借我們用！', val: 'grab' }, { label: '謝謝爺爺，我們一定會好好愛惜它。', val: 'thank', primary: true }] })]);
          if (c2 === 'thank') break;
          await talk([line(lolo('Worried'), '等等，這是爺爺最寶貝的東西……要先讓他放心。')]);
        }
        await talk([line(me, '謝謝爺爺，我們一定會好好愛惜它。'), line(mis('Worried'), '我們村民也保證，會小心使用石門。'), line(lolo('Happy'), '我也保證，絕對不會弄壞它！')]);
       
        await talk([line(otis('Smile'), '好……那我就借給你們。'), line(otis('Smile'), '石門很久沒用了，要充一個晚上的能量才能打開。'),
          line(ig('calm', true), oneDay ? '那我們準備好材料，等石門充好能量就出發！' : '那我們今晚準備好材料，明天一早出發！'), line(lolo('Happy'), oneDay ? '等一下，我們就能一起回基地幫忙了！' : '下次冒險，我們就能一起回基地幫忙了！')]);
        await stageCard(V, '<h2>⭐ 第 2 天完成！</h2><p>+' + GAME.STORY_STARS + ' 能量星星、🎲 神奇骰子 ×1</p><p class="muted small">' + (oneDay ? '接著穿過祖傳石門！' : '下次出發：穿過祖傳石門') + '</p>', '好！', 'fire-day2-card');
      } finally { V.close(); }
      if (child.preview || left) return;
      var first = store.finishFireDay2(child.id);
      if (first) toast('⭐ 完成「' + GAME.STORIES.igniDay2.name + '」：+' + GAME.STORY_STARS + ' 能量星星、🎲 神奇骰子 ×1', 'pos');
      if (!oneDay) toast('🚪 今天的劇情冒險完成了！下次出發穿過祖傳石門', 'pos');
    }
    // 2026-12-03 家長：底邊改照兩根石柱底部的斜度；右下內縮，不含旁邊的矮牆
    var GATE_OUTLINE = '50,61.8 49.7,40 50.4,30 52.3,21 55.5,15.5 60.5,9.6 65.5,7.8 70.5,8.4 74,10.5 78.5,14.3 81.8,19 83.6,26 83.6,48 81,49.5 80.8,70.6 71.4,67.6 56.9,62.8';
    /** G：點石門後跳出一個按鈕「傳送到火箭發射基地」（2026-12-03 家長：原本的 100 格虛擬地圖改成一個按鈕） */
    function gatePick(V) {
      return new Promise(function (resolve) {
        var box = document.createElement('div');
        box.className = 'fs5-grid-wrap'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '祖傳石門');
        box.innerHTML = '<div class="fs5-grid-panel"><h3>🚪 祖傳石門</h3><p>要去哪裡呢？</p>' +
          '<button type="button" class="btn primary block fs5-warp" data-testid="fs5-warp">🚀 傳送到火箭發射基地</button></div>';
        V.el.appendChild(box);
        box.querySelector('.fs5-warp').onclick = function () { box.remove(); resolve(); };
      });
    }
    /** 光圈轉場：白光從石門中間擴散蓋滿畫面 → 換場景 → 光慢慢退掉 */
    async function ringWarp(V, swap) {
      var ring = document.createElement('i'); ring.className = 'fs5-ring';
      V.el.querySelector('#fs5-scene').appendChild(ring);
      void ring.offsetWidth; ring.classList.add('grow');
      await sleep(A.reduceMotion ? 50 : 1000);
      swap();
      ring.classList.add('fade');
      await sleep(A.reduceMotion ? 50 : 800);
      ring.remove();
    }
    /** G：安全檢查清單（不計時、不會失敗）：點 3 個項目打勾，畫面跟著變化 */
    function safetyCheck(V) {
      var ITEMS = [{ id: 'stop', label: '確認火箭已經停機', done: '控制台的燈變成綠色了' }, { id: 'tape', label: '把危險的地方圍起來', done: '拉起黃黑色的隔離線' }, { id: 'gear', label: '大家戴好手套和護目鏡', done: '裝備都戴好了' }];
      return new Promise(function (resolve) {
        V.say('👆 一項一項點，做完安全檢查！');
        V.play.innerHTML = '<i class="fs5-lamp" id="fs5-lamp"></i><i class="fs5-tape" id="fs5-tape"></i><span class="fs5-gear" id="fs5-gear">✅ 🧤 手套 🥽 護目鏡 戴好了</span>';
        V.pad.innerHTML = '<ul class="fs5-check" data-testid="fs5-check">' + ITEMS.map(function (it) { return '<li><button type="button" data-chk="' + it.id + '" data-testid="fs5-chk-' + it.id + '"><i>☐</i>' + it.label + '</button></li>'; }).join('') + '</ul>';
        var left = ITEMS.length;
        V.pad.querySelector('ul').onclick = function (e) {
          var b = e.target.closest('[data-chk]');
          if (!b || b.classList.contains('on')) return;
          var id = b.getAttribute('data-chk'), it = ITEMS.filter(function (x) { return x.id === id; })[0];
          b.classList.add('on'); b.querySelector('i').textContent = '✅';
          V.el.querySelector(id === 'stop' ? '#fs5-lamp' : id === 'tape' ? '#fs5-tape' : '#fs5-gear').classList.add('on');
          V.say('✔ ' + it.done);
          if (--left === 0) setTimeout(function () { V.pad.innerHTML = ''; V.say(''); resolve(); }, A.reduceMotion ? 200 : 1000);
        };
      });
    }
    /** 第 3 天（G）：祖傳石門亮起來 → 點石門 → 虛擬地圖點第 80 格 → 光圈轉場 → 基地入口集結、米斯和魯莫當面向咚咚道歉 → 安全檢查 */
    async function fireDay3(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni, mis = WHO.mis, rumo = WHO.rumo, otis = WHO.otis;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var step = (p.fire && p.fire.d3) || 0, oneDay = store.fire80OneDay(child.id);
      var V = sceneStage(step === 0 ? B5.gateIdle : CORE.bg, '第 80 格第 3 天');
      function setStep(n) { step = n; if (!child.preview) store.setFireFlag(child.id, 'd3', n); }
      function talk(arr) { return standTalk(V, arr); }
      try {
        if (step === 0) {
         
          if (!oneDay) await stageCard(V, '<h2>🚪 第 3 天</h2><p class="muted small">上次：奧提斯爺爺願意借出祖傳石門。</p><p>今天：穿過石門回基地！</p>', '出發', 'fire-day3-start');
          await sleep(A.reduceMotion ? 100 : 400);
          await V.bg(B5.gateGlow, 1400);   // 石門慢慢亮起來
          await talk([line(otis('Smile'), '石門充好能量了。去吧，我在這裡等你們回來。'), line(ig('calm', true), '謝謝你，奧提斯爺爺。我們會好好愛惜它。')]);
          await new Promise(function (r) {
            V.say('👆 點發光的石門！');
            // 2026-12-03 家長：外框照著石門的輪廓（座標是場景的 %，量 gate_glow.webp 的石塊外緣）
            V.play.innerHTML = '<svg class="fs5-gate" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="' + GATE_OUTLINE + '"></polygon></svg>' +
              '<button type="button" class="fs5-gate-hit" data-testid="fs5-gate" aria-label="發光的祖傳石門" style="clip-path:polygon(' + GATE_OUTLINE.split(' ').map(function (p) { var q = p.split(','); return q[0] + '% ' + q[1] + '%'; }).join(',') + ')"></button>';
            V.play.querySelector('button').onclick = function () { V.play.innerHTML = ''; V.say(''); r(); };
          });
          await gatePick(V);
          await ringWarp(V, function () { V.bg(CORE.bg); V.left(null); V.right(null); });
          await talk([narr('（一陣光之後，大家站在基地入口，咚咚已經在等了）'), narr('（米斯和魯莫看到咚咚，停下了腳步）'),
            line(mis('Worried'), '咚咚……我的田被砸壞，太著急了，就懷疑是你。'), line(mis('Worried'), '我沒有先問清楚。對不起。'),
            line(rumo('Sorry'), '我只看到你的腳印，從來沒看到你丟石頭。'), line(rumo('Sorry'), '是我把猜的事說成真的，害你被趕走。對不起。'),
            line(WHO.giant('Lead', true), '（咚咚看了他們一會兒，然後指了指基地裡的材料）'), line(lolo('Happy'), '咚咚好像在說：先一起把基地修好吧！')]);
          setStep(1);
        }
        V.bg(CORE.bg); V.left(null); V.right(null);   // 伊格尼只在說話時站上場景（standTalk）
        await talk([line(ig('calm', true), '修理之前，我們先做好安全檢查。')]);
        V.right(null);   // 檢查時伊格尼不擋住右邊控制台的燈
        await safetyCheck(V);
        await talk([line(ig('calm', true), '停機確認、危險區隔開、裝備也戴好了。'), line(ig('calm', true), '故障的地方在基地更裡面，我們一步一步過去。'), line(me, '大家一起，出發！')]);
        await stageCard(V, '<h2>⭐ 第 3 天完成！</h2><p>+' + GAME.STORY_STARS + ' 能量星星</p><p class="muted small">第 80 格的故事完成了！可以繼續往前走</p>', '好！', 'fire-day3-card');
      } finally { V.close(); }
      if (child.preview) return;
      var first = store.finishFireDay3(child.id);
      if (first) toast('⭐ 完成「' + GAME.STORIES.igniDay3.name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      toast('🎉 第 80 格的故事完成了！可以繼續往前走', 'pos');
    }
    /** 無人機遙控器（2026-12-03 第 5 批）：每天 1 局「無人機回收垃圾」，3 分鐘、達到 30 分過關 */
    async function droneGame(child) {
      if (document.getElementById('fire-claw')) return;
      try { store.startDrone(child.id); } catch (err) { toast(err.message, 'neg'); return; }
      render();
      var score = await clawGame(child, { drone: true });
      var r;
      try { r = store.finishDrone(child.id, score); } catch (err) { toast(err.message, 'neg'); render(); return; }
      toast('🚁 無人機回收垃圾 ' + r.score + ' 分' + (r.stars ? '：+' + r.stars + ' 能量星星' : '') + (r.rides ? '、🚁 無人機載我 ×' + r.rides : ''), r.stars ? 'pos' : '');
      render();
      if (A.announceAchievements) A.announceAchievements(child.id);
    }

    return { FIRE_NPC: FIRE_NPC, FIRE_NOTES: FIRE_NOTES, firePreload: firePreload, fireDecor: fireDecor, fireWelcome: fireWelcome, fireNotes: fireNotes, fireTask: fireTask, findBlock: findBlock, clawGame: clawGame, droneGame: droneGame };   // clawGame：家長試玩 #claw-test   // findBlock：家長試玩 #find-test
  };
})();
