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
      misWorried: N + 'mis_worried.webp', misUpset: N + 'mis_upset.webp', misHappy: N + 'mis_happy.webp',   // 2026-12-06 開心（第 100 格送伊格尼出發）
      otisPeek: N + 'otis_peek.webp', otisClose: N + 'otis_close.webp',
      rumoUnsure: N + 'rumo_unsure.webp', rumoSorry: N + 'rumo_sorry.webp',
      // 2026-11-30 第 3 批：咚咚（岩石巨怪）6 個姿勢
      ddStack: N + 'dongdong_stack.webp', ddSad: N + 'dongdong_sad.webp', ddFix: N + 'dongdong_fix.webp',
      ddShake: N + 'dongdong_shake.webp', ddNod: N + 'dongdong_nod.webp', ddLead: N + 'dongdong_lead.webp'
    };
    // 2026-12-01 第 4 批＋第 1 天：伊格尼 4 個表情、基地核心場景、飛行夾爪、回收車
    var IGNI = { rage: N + 'igni_rage2.webp', annoyed: N + 'igni_annoyed.webp', sorry: N + 'igni_sorry2.webp', calm: N + 'igni_calm2.webp' };   // 2026-12-06 「2」版：去掉手和身體之間被包住的白色
    var CORE = { bg: 'images/fire/task/base_core.webp', droneOpen: I + 'drone_open.webp', droneHold: I + 'drone_hold.webp', cart: I + 'recycle_cart.webp', field: 'images/fire/task/field_find.webp',
      clawBg: 'images/fire/task/field_claw.webp', body: I + 'drone_body.webp', clawOpen: I + 'claw_open.webp', clawShut: I + 'claw_closed.webp' };   // 2026-12-01 娃娃機版分件
    var BATCH4_ART = [IGNI.rage, IGNI.annoyed, IGNI.sorry, IGNI.calm, CORE.bg, CORE.cart, CORE.clawBg, CORE.body, CORE.clawOpen, CORE.clawShut].concat(['part_plate', 'part_bracket', 'part_pipe', 'part_gear'].map(function (n) { return I + n + '.webp'; }));
    // 2026-12-03 第 5 批（docs/fire/BATCH5_STORYBOARD.md）：第 2 天車庫、村莊廣場（冒煙版）、奧提斯 2 張、祖傳石門（沒啟動／發光）、無人機遙控器
    var T5 = 'images/fire/task/';
    var B5 = { garage: T5 + 'tunnel_garage.webp', plaza: T5 + 'village_plaza.webp', smoke: T5 + 'village_plaza_smoke.webp', gateIdle: T5 + 'gate_idle.webp', gateGlow: T5 + 'gate_glow.webp',
      otisTalk: N + 'otis_talk.webp', otisSmile: N + 'otis_smile.webp', remote: I + 'drone_remote.webp' };
    var BATCH5_ART = Object.keys(B5).map(function (k) { return B5[k]; });
    // 2026-12-04 第 6 批（docs/fire/ART_BATCH6_PROMPTS.md）：第 90 格修復區＋工作姿勢、第 100 格發射台、控制中心、座艙、倒數鏡頭
    var B6 = { smoke: T5 + 'repair_smoke.webp', clear: T5 + 'repair_clear.webp', igniCtl: N + 'igni_control2.webp', ddHold: N + 'dongdong_hold.webp', ddCarry: N + 'dongdong_carry.webp',
      misFix: N + 'mis_fix2.webp', rumoRope: N + 'rumo_rope2.webp', loloClimb: N + 'lolo_climb.webp',
      pad: T5 + 'launch_pad.webp', control: T5 + 'mission_control.webp', cockpit: T5 + 'cockpit.webp', console: T5 + 'launch_console.webp', wide: T5 + 'pad_wide.webp', water: T5 + 'pad_water.webp',
      ignite: T5 + 'engine_ignite.webp', white: T5 + 'engine_whiteout.webp', low: T5 + 'rocket_low.webp', liftoff: T5 + 'liftoff.webp', far: T5 + 'launch_far.webp', farZoom: T5 + 'launch_far_zoom.webp', sky: T5 + 'rocket_sky.webp',
      shard: I + 'stone_shard.webp', patch: I + 'mission_patch.webp' };
    var BATCH6_CREW = ['smoke', 'clear', 'igniCtl', 'ddHold', 'ddCarry', 'misFix', 'rumoRope', 'loloClimb'].map(function (k) { return B6[k]; });
    var BATCH6_LAUNCH = ['pad', 'shard', 'control', 'cockpit', 'patch', 'console', 'wide', 'water', 'ignite', 'white', 'low', 'liftoff', 'far', 'farZoom', 'sky'].map(function (k) { return B6[k]; }).concat([FIRE_NPC.misHappy]);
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
    var preloaded = false, preloaded3 = false, preloaded4 = false, preloaded5 = false, preloaded6a = false, preloaded6b = false;
    function firePreload(board, player) {
      if (!board || board.id !== 'fire') return;
      if (!preloaded && player.pos <= 40) { preloaded = true; A.preloadImages(ALL_ART, 15000); }
      if (!preloaded3 && player.pos >= 33 && player.pos <= 65) { preloaded3 = true; A.preloadImages(BATCH3_ART, 15000); }   // 第 3 批：第 33 格起先下載
      if (!preloaded4 && player.pos >= 60 && player.pos <= 80) { preloaded4 = true; A.preloadImages(BATCH4_ART, 15000); }   // 第 4 批：第 60 格起先下載
      if (!preloaded5 && player.pos >= 76 && player.pos <= 80) { preloaded5 = true; A.preloadImages(BATCH5_ART, 20000); }   // 第 5 批：第 76 格起先下載（約 700KB）
      if (!preloaded6a && player.pos >= 84 && player.pos <= 90) { preloaded6a = true; A.preloadImages(BATCH6_CREW, 20000); }   // 第 6 批：第 90 格的圖，第 84 格起先下載
      if (!preloaded6b && player.pos >= 94 && player.pos <= 100) { preloaded6b = true; A.preloadImages(BATCH6_LAUNCH, 30000); }   // 第 100 格發射（約 1.2MB），第 94 格起先下載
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
      // 2026-12-04 第 6 批（docs/fire/BATCH6_STORYBOARD.md 家長定稿）：第 81～89 格往修復區、第 91～99 格先修好米斯的田
      82: { id: 'n82', lines: [['igni', 'calm', '跟著地上的綠色箭頭走，那是安全的路。']] },
      84: { id: 'n84', who: 'lolo', k: 'Worried', text: '黃黑線圍起來的地方很燙，我們不要靠近。' },
      86: { id: 'n86', lines: [['giant', 'Lead', '（咚咚扛著一大捆材料，走在最前面）']] },
      88: { id: 'n88', lines: [['mis', 'Worried', '前面就是冒白煙的地方了……大家小心。']] },
      92: { id: 'n92', lines: [['narr', '', '（接下來幾天，伊格尼每天下山，到米斯的田裡幫忙）']] },
      94: { id: 'n94', who: 'lolo', k: 'Happy', text: '咚咚也來了！田裡的大石頭一下就搬完了。' },
      96: { id: 'n96', lines: [['mis', 'Worried', '新的芽冒出來了……田終於修好了。']] },
      98: { id: 'n98', lines: [['rumo', 'Sorry', '田修好了，換我來幫忙檢查火箭！']] },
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
      await talkSeq(rows.map(function (r) {
        var w = r[0] === 'me' ? WHO.me(child) : r[0] === 'giant' ? WHO.giant(r[1], true) : r[0] === 'igni' ? WHO.igni(r[1], true) : r[0] === 'mis' ? WHO.mis(r[1]) : r[0] === 'rumo' ? WHO.rumo(r[1]) : r[0] === 'narr' ? { who: '', img: '' } : WHO.lolo(r[1]);
        return line(w, r[2]);
      }));
    }

    /** 火島任務入口（runStory 遇到火島時改走這裡）：每一關自己完成資料寫入 */
    async function fireTask(child, id) {
      if (id === 'otis') return fireOtis(child);
      if (id === 'farm') return fireFarm(child);
      if (id === 'dongdong') return fireDongdong(child);
      if (/^igniDay[123]$/.test(id)) return fire80(child, id);
      if (id === 'rocketCrew') return fireCrew(child);
      if (id === 'launch') return fireLaunch(child);
    }
    /**
     * 第 80 格三天（2026-12-03 第 5 批）：劇情日當天不能接著看下一天；第二次以上走火島（done80）三天一天連著演完。
     */
    async function fire80(child, id) {
      // 2026-12-16 逐格重玩（child.replay，也是 preview：不寫存檔）：三天一次演完；中途離開回傳 false（不給重玩獎勵）
      if (child.replay) { await fireDay1(child); if ((await fireDay2(child)) === false) return false; await fireDay3(child); return true; }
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
      if (!child.preview) {   // 重玩不再給故事物品（黑塊第 80 格第 1 天已經還給伊格尼）
        store.setFireFlag(child.id, 'block', true);
        toast('🎒 「奇怪的黑塊」收進背包了！（故事物品）', 'pos');
      }
      await talkSeq([
        line(WHO.me(child), '這些黑塊的邊邊都好平……真的是石頭嗎？'),
        line(WHO.lolo('Happy'), '先收著吧，說不定以後用得到。'),
        line(WHO.lolo('Happy'), '不然我們帶著這些，去問問岩石巨怪吧！'),
        line(WHO.mis('Worried'), '好吧……你們要小心一點，說不定牠會攻擊你們。')
      ]);
      if (!child.preview) fireDone(child, 'farm');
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
        '<p class="fv-say" id="fv-say" aria-live="polite"></p><div class="fv-mid" id="fv-mid"></div></div>';   // fv-mid：比較圖放在場景下方中間（2026-12-06 家長）
      document.body.appendChild(el);
      var giant = el.querySelector('#fv-giant'), inset = el.querySelector('#fv-inset'), play = el.querySelector('#fv-play'), say = el.querySelector('#fv-say');
      return {
        el: el, play: play, mid: el.querySelector('#fv-mid'),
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
        V.mid.innerHTML = '<div class="fv-cmp"><img class="fv-stone" src="' + VILLAGE.stone + '" alt="岩石巨怪的石頭" draggable="false">' +
          '<img class="fv-block" id="fv-block" data-testid="fv-block" src="' + VILLAGE.block + '" alt="奇怪的黑塊" draggable="false"></div>';
        var box = V.mid.querySelector('.fv-cmp'), blk = V.mid.querySelector('#fv-block'), stone = V.mid.querySelector('.fv-stone');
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
        V.play.innerHTML = ''; V.mid.innerHTML = '';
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
        V.mid.innerHTML = '<span class="fv-pair" data-testid="fv-pair"><img src="' + VILLAGE.stone + '" alt="咚咚的石頭" draggable="false"><img src="' + VILLAGE.block + '" alt="奇怪的黑塊" draggable="false"></span>';   // 2026-12-06 家長：比較圖放到場景下方中間
        await cmpTalk;
        V.mid.innerHTML = '';   // 2026-11-30 家長：「真的不一樣耶！」之後比較圖消失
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
    /** 移除「不用按好」的對話（L.passive） */
    function dropPassive() { [].forEach.call(document.querySelectorAll('.water-talk.passive'), function (x) { x.remove(); }); }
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
          if (CHEER[d]) { dropPassive(); talkSeq([line(WHO.me(child), CHEER[d], { passive: true, auto: 1800 })]); }   // 2026-12-06 家長：孩子忙著點，鼓勵的話自己消失，不用按「好」
          if (d === 1) { setTimeout(function () { dropPassive(); V.pad.innerHTML = ''; resolve(); }, A.reduceMotion ? 100 : 500); }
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
    /**
     * 2026-12-12 土島第 97 格四島之旅第 1 天：夾火山岩板版（opts.slab）。平平的岩板 3 塊（夾到放進車斗）、
     * 干擾物 3 個（裂開的岩板、有洞的火山石、圓石頭；夾到提示、放回，不扣分）。岩板圖是暫代圖（_v0），正式圖到了換檔名。
     */
    var SLAB = {
      need: 3, good: 'slab_flat', bad: ['slab_cracked', 'volcanic_rock', 'round_stone'],
      // 2026-12-13 家長：岩板浮在岩漿河上漂（像熔岩跳跳路）；不會失敗：漂出畫面再從另一邊漂回來、不計時。
      // 3 排岩漿（y＝畫面高度 %），一排往左、一排往右；每排 3 樣等距排開（平的岩板 5 塊＋干擾物 4 個，平的永遠夠 3 塊）；speed＝每秒走畫面寬度的幾 %
      rows: [{ y: 44, dir: 1, speed: 6, kinds: ['slab_flat', 'volcanic_rock', 'slab_flat'] }, { y: 54, dir: -1, speed: 7.5, kinds: ['slab_cracked', 'slab_flat', 'round_stone'] },
        { y: 64, dir: 1, speed: 5, kinds: ['slab_flat', 'slab_cracked', 'slab_flat'] }],
      span: [-8, 108],   // 漂到右邊 108% 就從左邊 -8% 再出現（反方向同理）
      art: { slab_flat: 'images/earth/trip/slab_flat.webp', slab_cracked: 'images/earth/trip/slab_cracked.webp' },   // 家長 12-13 交件
      bg: 'images/earth/trip/lava_claw_bg.webp', lava: [38.5, 69.5],   // 火山旁的空地背景；一整片岩漿（上下緣 %，3 排岩板在裡面往不同方向漂）
      why: { slab_cracked: '這塊裂開了，一烤就會斷掉！放回去，找沒有裂痕的。', volcanic_rock: '這塊石頭有好多洞，放肉會漏下去！放回去，找平平的岩板。', round_stone: '圓圓的石頭放不住肉，會滾來滾去！放回去，找平平的岩板。' }
    };
    function pieceSrc(kind) { return SLAB.art[kind] || I + kind + '.webp'; }
    function clawGame(child, opts) {
      var drone = !!(opts && opts.drone), slab = !!(opts && opts.slab);
      var pieces = [], tries = 0, kinds = CLAW.kinds.slice(), stones = CLAW.stones.slice().sort(function () { return Math.random() - .5; });
      var need = drone ? DRONE_GAME.blocks : slab ? SLAB.need : CLAW.count, gap = drone ? 9.5 : 13, size = drone ? 9 : slab ? 18 : 11, score = 0;
      if (slab) kinds = [];   // 岩板版：照 SLAB.rows 排（下面）
      else if (drone) {
        kinds = [];
        for (var d0 = 0; d0 < DRONE_GAME.blocks; d0++) kinds.push('black_block');
        for (var d1 = 0; d1 < DRONE_GAME.stones; d1++) kinds.push(CLAW.stones[d1 % CLAW.stones.length]);
        for (var d2 = 0; d2 < DRONE_GAME.crops; d2++) kinds.push(CLAW.crop);
      } else {
        kinds.push(CLAW.crop);
        for (var b0 = Math.floor(Math.random() * 3); b0 > 0; b0--) kinds.push(stones.pop());   // 干擾物共 1～3 個
      }
      if (slab) {
        var L = SLAB.span[1] - SLAB.span[0];
        SLAB.rows.forEach(function (R, ri) {
          R.kinds.forEach(function (kd, j) {
            pieces.push({ x: SLAB.span[0] + L * (j + (ri % 2) * 0.5) / R.kinds.length, y: R.y, row: ri, kind: kd, bad: kd === SLAB.good ? '' : 'slab', rot: Math.round(Math.random() * 16 - 8), got: false });
          });
        });
      }
      for (var i = kinds.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t0 = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t0; }
      var area = CLAW.field.map(function (r) { return (r[1] - r[0]) * (r[3] - r[2]); }), total = area[0] + area[1];
      for (var att = 0; !slab && att < 30 && pieces.length < kinds.length; att++) {   // 無人機版東西多：放不下就整盤重來
        pieces = []; tries = 0;
        while (pieces.length < kinds.length && tries++ < 4000) {
        var r = CLAW.field[Math.random() * total < area[0] ? 0 : 1], x = r[0] + Math.random() * (r[1] - r[0]), y = r[2] + Math.random() * (r[3] - r[2]);
        if (pieces.every(function (q) { return Math.hypot(q.x - x, (q.y - y) * 0.8) > gap; })) pieces.push({ x: x, y: y, kind: kinds[pieces.length], bad: slab ? (kinds[pieces.length] === SLAB.good ? '' : 'slab') : kinds[pieces.length] === CLAW.crop ? 'crop' : CLAW.stones.indexOf(kinds[pieces.length]) >= 0 ? 'stone' : '', rot: Math.round(Math.random() * 50 - 25), got: false });
        }
      }
      function headText() { return drone ? '⭐ ' + score + ' 分・⏱ ' + Math.floor(secs / 60) + ':' + ('0' + secs % 60).slice(-2) : slab ? '岩板 ' + got + ' / ' + need : '回收 ' + got + ' / ' + CLAW.count; }
      var secs = window.__cgpDroneSecs || DRONE_GAME.secs;
      var el = document.createElement('div');
      el.className = 'fire-claw'; el.id = 'fire-claw'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', drone ? '無人機回收垃圾' : slab ? '飛行夾爪夾火山岩板' : '飛行夾爪回收碎片');
      if (slab) el.classList.add('slab');
      if (drone) el.classList.add('drone');
      el.innerHTML = '<div class="fcw-head"><b>' + (drone ? '🚁 無人機回收垃圾' : slab ? '🪨 夾火山岩板' : '🚁 飛行夾爪回收碎片') + '</b><span class="fcw-count" id="fcl-count" data-testid="fcl-count">' + (drone ? '⭐ 0 分' : slab ? '岩板 0 / ' + SLAB.need : '回收 0 / ' + CLAW.count) + '</span></div>' +
        '<div class="fcw-stage" id="fcw-stage" data-testid="fcl-art"><img class="fcw-bg" src="' + (slab ? SLAB.bg : CORE.clawBg) + '" alt="" draggable="false">' +
        (slab ? '<i class="fcw-lava" style="top:' + SLAB.lava[0] + '%;height:' + (SLAB.lava[1] - SLAB.lava[0]) + '%"></i>' : '') +   // 一整片岩漿（沿用熔岩跳跳路的 lava.webp，上下岸邊是黑色岩石）
        pieces.map(function (q, k) { return '<img class="fcw-piece" data-k="' + k + '" data-testid="fcl-piece"' + (q.bad ? ' data-bad="' + q.bad + '"' : '') + ' data-kind="' + q.kind + '" src="' + pieceSrc(q.kind) + '" alt="" draggable="false" style="left:' + q.x.toFixed(1) + '%;top:' + q.y.toFixed(1) + '%;width:' + (size * depthScale(q.y)).toFixed(1) + '%;--rot:' + q.rot + 'deg">'; }).join('') +
        '<div class="fcw-truck" style="left:' + CLAW.truck.x + '%;top:' + CLAW.truck.y + '%;width:' + CLAW.truck.w + '%"><img src="' + CORE.cart + '" alt="裝載車" draggable="false">' +
        '<span class="fcw-bed" id="fcl-bed" data-testid="fcl-bed" style="left:' + CLAW.bed.x0 + '%;top:' + CLAW.bed.y0 + '%;width:' + (CLAW.bed.x1 - CLAW.bed.x0) + '%;height:' + (CLAW.bed.y1 - CLAW.bed.y0) + '%"></span>' +
        '<span class="fcw-pile" id="fcl-pile" style="left:' + CLAW.bed.x0 + '%;top:' + CLAW.bed.y0 + '%;width:' + (CLAW.bed.x1 - CLAW.bed.x0) + '%;height:' + (CLAW.bed.y1 - CLAW.bed.y0) + '%"></span>' +
        '<span class="fcw-tag truck">裝載車</span></div>' +
        '<i class="fcw-beam" id="fcw-beam"></i><i class="fcw-aim" id="fcl-aim" data-testid="fcl-aim"><span class="fcw-tag aimtag" id="fcw-aimtag">' + (slab ? '對準岩板' : '對準廢料') + '</span></i>' +
        '<i class="fcw-cable" id="fcw-cable"></i><span class="fcw-claw" id="fcw-claw"><img class="fcw-held" id="fcw-held" alt="" hidden draggable="false"><img class="fcw-clawimg" id="fcw-clawimg" src="' + CORE.clawOpen + '" alt="" draggable="false"></span>' +
        '<img class="fcw-body" id="fcl-drone" data-testid="fcl-drone" src="' + CORE.body + '" alt="飛行夾爪" draggable="false"></div>' +
        '<p class="fcw-say" id="fcl-say" aria-live="polite">' + (slab ? '把圈圈移到岩漿河上，等平的岩板漂過來再抓！' : '用方向鍵移動夾爪，對準廢料！') + '</p>' +
        '<div class="fcw-ctrl"><div class="fcl-pad"><button type="button" data-mv="0,-1" class="up" aria-label="往前">▲</button><button type="button" data-mv="-1,0" class="lf" aria-label="往左">◀</button>' +
        '<button type="button" data-mv="1,0" class="rt" aria-label="往右">▶</button><button type="button" data-mv="0,1" class="dn" aria-label="往後">▼</button></div>' +
        '<div class="fcw-btns"><button type="button" class="fcw-grab" id="fcl-grab" data-testid="fcl-grab">🦾 抓取</button><button type="button" class="fcw-drop" id="fcl-drop" data-testid="fcl-drop" disabled>📦 放下</button></div></div>';
      document.body.appendChild(el);
      var toastNow = document.getElementById('toast'); if (toastNow) toastNow.hidden = true;   // 2026-12-06：地圖上的提示不要蓋到遊戲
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
      // 2026-12-13 岩板版：岩板和干擾物在岩漿河上漂（漂出畫面從另一邊回來）；自動測試可以用 window.__cgpLavaSpeed＝0 停住
      var floatT = performance.now();
      function floatStep(now) {
        if (!el.isConnected) return;
        var dt = Math.min(0.1, Math.max(0, (now - floatT) / 1000)), L = SLAB.span[1] - SLAB.span[0];
        var k = window.__cgpLavaSpeed == null ? 1 : Number(window.__cgpLavaSpeed) || 0;
        floatT = now;
        if (!document.hidden) pieces.forEach(function (q, i) {
          if (q.got || q.hold) return;
          var R = SLAB.rows[q.row];
          q.x += R.dir * R.speed * dt * k * (A.reduceMotion ? 0.6 : 1);
          if (q.x > SLAB.span[1]) q.x -= L;
          if (q.x < SLAB.span[0]) q.x += L;
          var pe = stage.querySelector('.fcw-piece[data-k="' + i + '"]');
          if (pe) pe.style.left = q.x.toFixed(2) + '%';
        });
        requestAnimationFrame(floatStep);
      }
      if (slab) requestAnimationFrame(floatStep);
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
        else { clawImg.src = CORE.clawOpen; claw.classList.add('part'); held.src = pieceSrc(pieces[k].kind); held.hidden = false; }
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
          else if (slab) await talkSeq([line(WHO.igni('calm', true), '烤肉要用平平整整、沒有洞、也沒有裂痕的火山岩板。'),
            line(WHO.igni('calm', true), '岩板會跟著岩漿漂！把圈圈移到岩漿河上，等平的岩板漂過來再按「抓取」。'),
            line(WHO.igni('calm', true), '夾起來以後，移到裝載車上按「放下」。我們要 ' + SLAB.need + ' 塊！沒夾到也沒關係，它們會再漂回來。')]);
          else await talkSeq([line(WHO.igni('calm', true), '看到地上的圈圈了嗎？用方向鍵把它移到廢料上，按「抓取」。'),
            line(WHO.igni('calm', true), '抓起來以後，移到裝載車的車斗上，按「放下」就好了！')]);
          el.classList.remove('teach');   // 開始操作：只留「裝載車」
          busy = false; sync();
          if (drone) {   // 3 分鐘倒數
            cnt.textContent = headText(); say.textContent = '黑塊 1 塊 10 分，30 分就過關！';
            tick = setInterval(function () { if (document.hidden) return;   // 2026-12-06 家長：切到背景（接電話、鎖螢幕）時暫停倒數
              secs = Math.max(0, secs - 1); cnt.textContent = headText(); if (secs <= 10) cnt.classList.add('hurry'); if (!secs) finishGame('time'); }, 1000);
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
          if (slab) {   // 岩板會漂：夾爪放到底的那一刻，看看夾到哪一塊
            best = -1; bd = 1e9;
            pieces.forEach(function (q, k) { if (q.got || q.hold) return; var d = Math.hypot((q.x - tx) / 100 * W, (q.y - ty) / 100 * H); if (d < bd) { bd = d; best = k; } });
          }
          if (best < 0 || bd > W * CLAW.reach * depthScale(pieces[best].y)) {   // 遠的碎片比較小，抓得到的距離也跟著縮
            claw.classList.add('miss'); await sleep(A.reduceMotion ? 50 : 250); claw.classList.remove('miss');
            await animDrop(0, 550);
            say.textContent = '沒夾到，再對準一點！';
          } else {
            var pel = stage.querySelector('.fcw-piece[data-k="' + best + '"]');
            pel.classList.add('got'); pieces[best].hold = true;   // 夾在爪子上的不跟著岩漿漂
            hold(best);
            await sleep(A.reduceMotion ? 50 : 250);
            await animDrop(0, 650);   // 拉上來
            if (pieces[best].bad) {   // 干擾物：提示、放回田裡（任務版不扣分；無人機版夾到農作物扣 20 分）
              if (drone && pieces[best].bad === 'crop') { score = Math.max(0, score - DRONE_GAME.crop); cnt.textContent = headText(); cnt.classList.remove('minus'); void cnt.offsetWidth; cnt.classList.add('minus'); }
              say.textContent = pieces[best].bad === 'slab' ? '🪨 ' + SLAB.why[pieces[best].kind] : pieces[best].bad === 'crop' ? (drone ? '🌱 碰到作物了！扣 ' + DRONE_GAME.crop + ' 分，輕輕放回去。' : '🌱 那是農作物！不能破壞農作物，輕輕放回去。') : (drone ? '🪨 這不是垃圾喔！放回去，找黑黑的黑塊。' : '🪨 這不是火箭碎片喔！放回去，再找找黑黑的零件。');
              await sleep(A.reduceMotion ? 200 : 900);
              await animDrop(1, 550); hold(-1);
              if (slab) { pieces[best].x = tx; pel.style.left = tx.toFixed(2) + '%'; }   // 放回岩漿河上，從夾爪的位置接著漂
              pieces[best].hold = false; pel.classList.remove('got'); await animDrop(0, 450);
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
          var fall = document.createElement('img'); fall.className = 'fcw-fall'; fall.src = pieceSrc(pieces[k].kind); fall.alt = '';
          var cr = claw.getBoundingClientRect(), sr = stage.getBoundingClientRect();
          fall.style.left = (cr.x + cr.width / 2 - sr.x) + 'px'; fall.style.top = (cr.y + cr.height * 0.8 - sr.y) + 'px';
          stage.appendChild(fall); hold(-1);
          var br = bed.getBoundingClientRect();
          void fall.offsetWidth; fall.style.top = (br.y + br.height * 0.6 - sr.y) + 'px';
          await sleep(A.reduceMotion ? 60 : 420);
          fall.remove();
          var slot = got, cols = drone ? 5 : 4;   // 車斗裡一格一格排好（任務版 4 × 2、無人機版 5 × 2）
          pile.insertAdjacentHTML('beforeend', '<img src="' + pieceSrc(pieces[k].kind) + '" alt="" draggable="false" style="left:' + (drone ? 12 + (slot % cols) * 19 : 16 + (slot % cols) * 22) + '%;top:' + (38 + Math.floor(slot / cols) * 30) + '%">');
          holding = -1; got++;
          if (drone && !over) score += DRONE_GAME.block;
          cnt.textContent = headText();
          await animDrop(0, 300);
          busy = false; sync();
          if (drone) { if (got >= need) finishGame('all'); else if (!over) say.textContent = '+10 分！' + (score >= DRONE_GAME.pass ? '已經過關了，繼續加油！' : '還差 ' + (DRONE_GAME.pass - score) + ' 分過關。'); return; }
          if (got < need) { say.textContent = '放進車斗了！還有 ' + (need - got) + ' 塊。'; return; }
          say.textContent = slab ? need + ' 塊火山岩板都放進車斗了！' : '8 塊碎片都回收了！';
          el.querySelector('.fcw-ctrl').innerHTML = '<button type="button" class="btn primary block" id="fcl-done" data-testid="fcl-done">' + (slab ? '🎉 岩板夾好了！' : '🎉 全部回收了！') + '</button>';
          el.querySelector('#fcl-done').onclick = function () { window.removeEventListener('resize', place); el.remove(); resolve(); };
        };
      });
    }
    /** B：緊急停機（程式畫的溫度錶＋紅色按鈕）；按下後指針從黃色慢慢回到綠色 */
    function emergencyStop(V) {
      return new Promise(function (resolve) {
        V.say('按下紅色的「緊急停機」！');
        // 2026-12-06 家長：溫度錶和按鈕放在場景下方中間（原本蓋在場景上）
        V.pad.innerHTML = '<div class="fc-panel"><div class="fc-gauge"><i class="fc-needle" id="fc-needle"></i></div>' +
          '<button type="button" class="fc-stop" id="fc-stop" data-testid="fc-stop">緊急<br>停機</button></div>';
        var stop = V.pad.querySelector('#fc-stop'), needle = V.pad.querySelector('#fc-needle');
        stop.onclick = function () {
          stop.disabled = true; stop.classList.add('pressed');
          needle.classList.add('cool');
          V.say('溫度慢慢降下來了……');
          setTimeout(function () { V.pad.innerHTML = ''; V.say(''); resolve(); }, A.reduceMotion ? 300 : 1900);
        };
      });
    }
    async function fireDay1(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var V = coreStage();
      function talkSeq(arr) { return A.talkSeq(arr.map(function (L) { return Object.assign({}, L, { onShow: function () { V.ddLine(L.img); } }); })); }   // 咚咚輪到牠才出現
      var step = child.replay ? 0 : (p.fire && p.fire.d1) || 0;   // 重玩：從頭演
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
          V.play.innerHTML = '<div class="fc-card" data-testid="fire-day1-card"><h2>⭐ 第 1 天完成！</h2>' + (child.replay ? '' : '<p>+' + GAME.STORY_STARS + ' 能量星星</p>') + '<p class="muted small">' + (child.replay || store.fire80OneDay(child.id) ? '接著搭火山隧道快車下山！' : '下次出發：搭火山隧道快車下山') + '</p>' +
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
      var step = child.replay ? 0 : (p.fire && p.fire.d2) || 0, oneDay = !!child.replay || store.fire80OneDay(child.id);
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
        await stageCard(V, '<h2>⭐ 第 2 天完成！</h2>' + (child.replay ? '' : '<p>+' + GAME.STORY_STARS + ' 能量星星、🎲 神奇骰子 ×1</p>') + '<p class="muted small">' + (oneDay ? '接著穿過祖傳石門！' : '下次出發：穿過祖傳石門') + '</p>', '好！', 'fire-day2-card');
      } finally { V.close(); }
      if (child.preview || left) return !left;
      var first = store.finishFireDay2(child.id);
      if (first) toast('⭐ 完成「' + GAME.STORIES.igniDay2.name + '」：+' + GAME.STORY_STARS + ' 能量星星、🎲 神奇骰子 ×1', 'pos');
      if (!oneDay) toast('🚪 今天的劇情冒險完成了！下次出發穿過祖傳石門', 'pos');
    }
    // 2026-12-03 家長：底邊改照兩根石柱底部的斜度；右下內縮，不含旁邊的矮牆
    var GATE_OUTLINE = '50,61.8 49.7,40 50.4,30 52.3,21 55.5,15.5 60.5,9.6 65.5,7.8 70.5,8.4 74,10.5 78.5,14.3 81.8,19 83.6,26 83.6,48 81,49.5 80.8,70.6 71.4,67.6 56.9,62.8';
    /** G：點石門後跳出一個按鈕「傳送到火箭發射基地」（2026-12-03 家長：原本的 100 格虛擬地圖改成一個按鈕） */
    function gatePick(V) {
      return new Promise(function (resolve) {
        var box = document.createElement('div');   // 2026-12-06 家長：放在場景下方（原本蓋在畫面中間，會擋到伊格尼的臉）
        box.className = 'fs5-gate-pick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '祖傳石門');
        box.innerHTML = '<div class="fs5-grid-panel"><h3>🚪 祖傳石門</h3><p>要去哪裡呢？</p>' +
          '<button type="button" class="btn primary block fs5-warp" data-testid="fs5-warp">🚀 傳送到火箭發射基地</button></div>';
        V.pad.appendChild(box);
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
      var step = child.replay ? 0 : (p.fire && p.fire.d3) || 0, oneDay = !!child.replay || store.fire80OneDay(child.id);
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
            V.right(null); V.left(IGNI.calm);   // 2026-12-06 家長：伊格尼先站到左邊，石門外框才不會擋到他的臉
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
        await stageCard(V, '<h2>⭐ 第 3 天完成！</h2>' + (child.replay ? '' : '<p>+' + GAME.STORY_STARS + ' 能量星星</p>') + '<p class="muted small">第 80 格的故事完成了！可以繼續往前走</p>', '好！', 'fire-day3-card');
      } finally { V.close(); }
      if (child.preview) return;
      var first = store.finishFireDay3(child.id);
      if (first) toast('⭐ 完成「' + GAME.STORIES.igniDay3.name + '」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      toast('🎉 第 80 格的故事完成了！可以繼續往前走', 'pos');
    }
    /* ================= 2026-12-04 第 6 批：第 90 格火箭搶修隊、第 100 格安全發射（docs/fire/BATCH6_STORYBOARD.md） ================= */
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function shuffled(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    /** 重玩時問要不要略過對話（第二次以上走火島） */
    async function askSkip(text) {
      var v = await talkSeq([line(WHO.lolo('Happy'), text, { choices: [{ label: '⏩ 直接開始', val: 'skip', primary: true }, { label: '再看一次對話', val: 'watch' }] })]);
      return v === 'skip';
    }
    // ---------- 第 90 格：火箭搶修隊 ----------
    var CREW = [
      { id: 'dd', name: '咚咚', skill: '力氣最大', img: B6.ddHold },   // 2026-12-06 家長：人物卡改放成功維修的圖（取代簡圖）
      { id: 'mis', name: '米斯', skill: '很會修水管', img: B6.misFix },
      { id: 'rumo', name: '魯莫', skill: '很會綁繩結', img: B6.rumoRope },
      { id: 'lolo', name: '洛洛', skill: '很會爬高高', img: B6.loloClimb },
      { id: 'me', name: '我', skill: '眼睛最仔細', img: '' }
    ];
    var CREW_ROUNDS = [
      { say: '大管子歪掉了，快要壓下來了！', ok: 'dd', pose: B6.ddHold, who: '咚咚', text: '（咚咚用雙手穩穩托住大管子）', hint: '要很大很大的力氣，誰的力氣最大？' },
      { say: '冷卻水管裂了一條縫，一直在漏水！', ok: 'mis', pose: B6.misFix, who: '米斯', text: '田裡的水管我修過好多次，交給我！', hint: '誰很會修水管呢？' },
      { say: '支架一直晃，要用繩子綁緊！', ok: 'rumo', pose: B6.rumoRope, who: '魯莫', text: '我綁的繩結，牛都拉不開！', hint: '誰很會綁繩結呢？' },
      { say: '最上面的排氣口卡住了，煙出不去！', ok: 'lolo', pose: B6.loloClimb, who: '洛洛', text: '上面的排氣孔交給我，我爬得上去！', hint: '排氣口好高，誰最會爬高？' },
      { say: '感測器的線鬆了，要接回對的接頭！', ok: 'me', hint: '要看得很仔細，那就是你啦！' },
      { say: '新的冷卻槽好重，要搬到架子上！', ok: 'dd', pose: B6.ddCarry, who: '咚咚', text: '（咚咚把冷卻槽扛起來，輕輕放到架子上）', hint: '這個好重，誰的力氣最大？' },
      { say: '最後一條新水管，要拉上去固定好！', ok: 'rumo', pose: B6.rumoRope, who: '魯莫', text: '拉繩子我最拿手，大家一起拉！', hint: '要用繩子拉上去，誰最會用繩子？' }
    ];
    /** 修復區舞台：沿用 sceneStage，再加上溫度條、白煙、控制室小窗（伊格尼）、工作姿勢圖 */
    function crewStage() {
      var V = sceneStage(B6.smoke, '第 90 格火箭搶修隊');
      V.el.classList.add('fire-crew');
      V.el.querySelector('#fs5-scene').insertAdjacentHTML('beforeend',
        '<i class="f6-steam" id="f6-steam" aria-hidden="true"><b></b><b></b><b></b><b></b></i>' +
        '<div class="f6-window" id="f6-window" hidden><img src="' + B6.igniCtl + '" alt="控制室裡的伊格尼" draggable="false"></div>' +
        '<img class="f6-pose" id="f6-pose" alt="" hidden draggable="false">' +
        '<div class="f6-temp" data-testid="f6-temp" aria-label="溫度條"><span>🌡️</span><div><i id="f6-temp-bar"></i></div></div>');
      var bar = V.el.querySelector('#f6-temp-bar'), steam = V.el.querySelector('#f6-steam'), pose = V.el.querySelector('#f6-pose');
      V.el.querySelector('#fs5-scene').appendChild(V.play);   // 互動層放最上面
      V.setTemp = function (t) {
        V.temp = t; bar.style.width = (t * 10).toFixed(0) + '%';
        bar.className = t >= 7 ? 'hot' : t >= 4 ? 'warm' : 'ok';
        steam.style.opacity = Math.max(0, (t - 1) / 9).toFixed(2);
        V.el.setAttribute('data-temp', Math.round(t));
      };
      V.windowOn = function (on) { V.el.querySelector('#f6-window').hidden = !on; };
      V.pose = function (src) {
        if (!src) { pose.hidden = true; return; }
        pose.src = src; pose.hidden = false; pose.classList.remove('bump'); void pose.offsetWidth; pose.classList.add('bump');
      };
      V.setTemp(10);
      return V;
    }
    /** 搶修隊卡片：5 個頭像按鈕（第 1 回合後一直留在畫面下方）；pick() 等孩子點一個 */
    function crewCard(V, child) {
      V.pad.innerHTML = '<div class="f6-crew" data-testid="f6-crew">' + CREW.map(function (c) {
        var img = c.id === 'me' ? 'images/characters/v2/' + charIdOf(child) + '.webp' : c.img;
        return '<button type="button" data-crew="' + c.id + '" data-testid="f6-crew-' + c.id + '" disabled><img src="' + img + '" alt="" draggable="false"><b>' + c.name + '</b><small>' + c.skill + '</small></button>';
      }).join('') + '</div>';
      var box = V.pad.querySelector('.f6-crew');
      return {
        pick: function () {
          return new Promise(function (r) {
            box.classList.add('ask');
            [].forEach.call(box.querySelectorAll('button'), function (b) { b.disabled = false; });
            box.onclick = function (e) {
              var b = e.target.closest('[data-crew]');
              if (!b) return;
              box.onclick = null; box.classList.remove('ask');
              [].forEach.call(box.querySelectorAll('button'), function (x) { x.disabled = true; });
              r(b.getAttribute('data-crew'));
            };
          });
        }
      };
    }
    /** 第 6 回合：感測器接頭配對（● ▲ ■；先點線頭再點形狀一樣的插座；不計時、不會失敗） */
    function sensorMatch(V) {
      var SH = [{ k: 'circle', t: '●' }, { k: 'tri', t: '▲' }, { k: 'square', t: '■' }];
      return new Promise(function (resolve) {
        var socks = shuffled(SH);
        V.say('👆 先點一條線頭，再點形狀一樣的插座！');
        V.play.innerHTML = '<div class="f6-sensor" data-testid="f6-sensor"><b>感測器接頭</b><div class="f6-cols"><div>' +
          SH.map(function (s) { return '<button type="button" class="f6-plug" data-plug="' + s.k + '" data-testid="f6-plug-' + s.k + '">' + s.t + '<i></i></button>'; }).join('') + '</div><div>' +
          socks.map(function (s) { return '<button type="button" class="f6-sock" data-sock="' + s.k + '" data-testid="f6-sock-' + s.k + '"><i></i>' + s.t + '</button>'; }).join('') +
          '</div></div><p class="f6-ok" hidden>✅ 感測器正常</p></div>';
        var box = V.play.querySelector('.f6-sensor'), sel = null, left = 3;
        box.onclick = function (e) {
          var pl = e.target.closest('[data-plug]'), so = e.target.closest('[data-sock]');
          if (pl && !pl.classList.contains('done')) {
            [].forEach.call(box.querySelectorAll('.f6-plug'), function (x) { x.classList.remove('sel'); });
            pl.classList.add('sel'); sel = pl.getAttribute('data-plug'); return;
          }
          if (!so || so.classList.contains('done')) return;
          if (!sel) { V.say('先點左邊的一條線頭喔！'); return; }
          var plug = box.querySelector('[data-plug="' + sel + '"]');
          if (so.getAttribute('data-sock') !== sel) {
            plug.classList.remove('sel', 'back'); void plug.offsetWidth; plug.classList.add('back'); sel = null;
            V.say('形狀不一樣喔，再看看！'); return;
          }
          plug.classList.remove('sel'); plug.classList.add('done'); so.classList.add('done'); sel = null;
          V.say('喀！接上了！');
          if (--left === 0) {
            box.onclick = null; box.querySelector('.f6-ok').hidden = false; V.say('');
            setTimeout(function () { V.play.innerHTML = ''; resolve(); }, A.reduceMotion ? 300 : 1200);
          }
        };
      });
    }
    async function fireCrew(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni, mis = WHO.mis;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var igCtl = { who: '伊格尼', img: B6.igniCtl };
      var replay = !!(p.fire && p.fire.launched);
      var V = crewStage(), perfect = true;
      function talk(arr) { return standTalk(V, arr); }
      A.preloadImages(BATCH6_CREW, 8000);
      try {
        var skip = replay && await askSkip('要再看一次開頭的對話嗎？');
        if (!skip) {
          await sleep(A.reduceMotion ? 100 : 500);
          await talk([narr('（大家來到修復區，管子冒著白煙，警示燈一直閃）'), line(ig('annoyed', true), '讓開，我自己來！我一個人就能修好！'),
            narr('（伊格尼用力抬大管子，管子動也不動）')]);
          V.shake();
          await talk([line(ig('rage', true), '為什麼抬不動！再拖下去就來不及了！'), line(me, '伊格尼，先停一下。我們一起深呼吸。')]);
          V.right(null);
          await breathe(V, 3, 10, 8);
          await talk([line(ig('calm', true), '……呼。我又想一個人做完所有的事了。'), line(ig('calm', true), '這台機器太大了，我一個人做不到。'),
            line(ig('sorry', true), '我需要大家幫忙。你們願意幫我嗎？'), line(lolo('Happy'), '當然願意！你告訴我們要做什麼。'),
            line(ig('calm', true), '我去控制室看螢幕，哪裡壞了我來說。'), line(ig('calm', true), '你幫我想想：每件事交給誰最適合？')]);
        } else V.setTemp(8);
        V.right(null); V.windowOn(true);
        var card = crewCard(V, child);
        var rounds = replay ? shuffled(CREW_ROUNDS) : CREW_ROUNDS;
        for (var k = 0; k < rounds.length; k++) {
          var R = rounds[k];
          V.el.setAttribute('data-round', k + 2);
          // 2026-12-06 家長：伊格尼說狀況時不用按「好」，孩子直接點人物；選對／選錯自動接下一句
          talk([line(igCtl, R.say, { passive: true })]);
          for (;;) {
            V.say('👆 這件事交給誰？');
            var pick = await card.pick();
            V.say('');
            dropPassive();
            if (pick === R.ok) break;
            perfect = false;
            talk([line(igCtl, R.hint, { passive: true })]);
          }
          if (R.ok === 'me') {
            await talk([line(me, '讓我仔細看看形狀！', { passive: true, auto: 1500 })]);
            await sensorMatch(V);
          } else {
            V.pose(R.pose);
            await talk([line({ who: R.who, img: R.pose }, R.text, { passive: true, auto: 2200 })]);
          }
          V.setTemp(8 - (k + 1));
          await sleep(A.reduceMotion ? 100 : 500);
          V.pose(null);
        }
        V.pad.innerHTML = ''; V.windowOn(false);
        await V.bg(B6.clear, 1200);
        await talk([narr('（溫度條降到綠色，白煙慢慢散掉了）'), line(ig('calm', true), '溫度正常了……我們成功了！'), line(lolo('Happy'), '大家一起做，真的好厲害！'),
          line(ig('calm', true), '一個人做不到的事，大家一起就做到了。'), line(ig('sorry', true), '謝謝你們。謝謝你，咚咚。'),
          line(WHO.giant('Nod', true), '（咚咚點點頭，把最後一捆材料放好）'), line(mis('Worried'), '基地修好了，可是我的田還沒修好喔。'),
          line(ig('sorry', true), '我記得。我每天都會去田裡幫忙，直到修好。')]);
        V.right(null); V.left(null);
        await stageCard(V, '<h2>⭐ 火箭搶修隊完成！</h2>' + (child.replay ? '' : '<p>+' + GAME.STORY_STARS + ' 能量星星</p>') + (perfect ? '<p class="muted small">每一回合都一次就選對了，好厲害！</p>' : ''), '好！', 'f6-crew-card');
      } finally { V.close(); }
      if (child.preview) return;
      var first = store.finishRocketCrew(child.id, perfect);
      if (first) toast('⭐ 完成任務「火箭搶修隊」：+' + GAME.STORY_STARS + ' 能量星星', 'pos');
      if (A.announceAchievements) A.announceAchievements(child.id);
    }

    // ---------- 第 100 格：安全發射 ----------
    var snd = { ctx: null, rumble: null };
    function audio() {
      if (A.soundOn && !A.soundOn()) return null;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        snd.ctx = snd.ctx || new AC();
        if (snd.ctx.state === 'suspended') snd.ctx.resume();
        return snd.ctx;
      } catch (e) { return null; }
    }
    /** 無線電「嗶」（n 聲） */
    function beep(n, hz) {
      var c = audio(); if (!c) return;
      try {
        for (var i = 0; i < (n || 1); i++) {
          var t = c.currentTime + 0.02 + i * 0.16, o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.value = hz || 1320;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
          o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.13);
        }
      } catch (e) { /* 音效失敗不影響畫面 */ }
    }
    /** 引擎轟鳴：雜訊＋低通；level 0～1；0 慢慢停 */
    function rumble(level, sec) {
      var c = audio(); if (!c) return;
      try {
        if (!snd.rumble && level > 0) {
          var buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
          for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          var src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
          src.buffer = buf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 220; g.gain.value = 0.0001;
          src.connect(lp); lp.connect(g); g.connect(c.destination); src.start();
          snd.rumble = { src: src, g: g, lp: lp };
        }
        if (!snd.rumble) return;
        var now = c.currentTime, R = snd.rumble;
        R.g.gain.cancelScheduledValues(now); R.g.gain.setValueAtTime(Math.max(0.0001, R.g.gain.value), now);
        R.g.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * 0.5), now + (sec || 0.8));
        R.lp.frequency.setValueAtTime(R.lp.frequency.value, now); R.lp.frequency.linearRampToValueAtTime(160 + level * 500, now + (sec || 0.8));
        if (level <= 0) { setTimeout(function () { try { R.src.stop(); } catch (e) { /* 已停 */ } }, (sec || 0.8) * 1000 + 100); snd.rumble = null; }
      } catch (e) { /* 音效失敗不影響畫面 */ }
    }
    function launchFast() { return !!window.__cgpLaunchFast; }
    /** 手機震動（支援的手機才有；減少動態效果時不震） */
    function buzz(pattern) { try { if (!A.reduceMotion && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* 不支援就算了 */ } }
    function tick(ms) { return sleep(launchFast() ? Math.min(ms, 60) : ms); }
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    /** GO／NO GO：洛洛依序點名，孩子點閃的卡片 → 那一組喊 GO */
    function goNoGo(V, talk) {
      var ig = WHO.igni, lolo = WHO.lolo;
      var G = [
        { name: '天氣組', img: FIRE_NPC.loloTelescope, L: line(lolo('Telescope'), '天空晴朗，沒有東西擋路——GO！') },
        { name: '地面組', img: FIRE_NPC.rumoUnsure, L: line(WHO.rumo('Unsure'), '大家都在安全線後面——GO！') },
        { name: '冷卻組', img: FIRE_NPC.misWorried, L: line(WHO.mis('Worried'), '管線溫度正常——GO！') },
        { name: '支撐組', img: FIRE_NPC.ddNod, L: line(WHO.giant('Nod', true), '（咚咚用力點頭，比出大拇指）——GO！') },
        { name: '火箭組', img: IGNI.calm, L: line(ig('calm', true), '火箭一切正常——GO！') }
      ];
      return (async function () {
        V.play.innerHTML = '<div class="f6-go" data-testid="f6-go">' + G.map(function (g, i) {
          return '<button type="button" data-go="' + i + '" data-testid="f6-go-' + i + '" disabled><img src="' + g.img + '" alt="" draggable="false"><b>' + g.name + '</b><span>？</span></button>';
        }).join('') + '</div>';
        var box = V.play.querySelector('.f6-go');
        for (var i = 0; i < G.length; i++) {
          await talk([autoLine(radio(G[i].name + '？'))]);
          var b = box.querySelector('[data-go="' + i + '"]');
          b.disabled = false; b.classList.add('ask');
          V.say('👆 點閃閃的「' + G[i].name + '」！');
          await new Promise(function (r) { b.onclick = function () { b.onclick = null; r(); }; });
          b.disabled = true; b.classList.remove('ask'); b.classList.add('on'); b.querySelector('span').textContent = 'GO';
          V.say(''); beep(2);
          await talk([autoLine(G[i].L)]);
        }
        box.insertAdjacentHTML('beforeend', '<p class="f6-go-big" data-testid="f6-go-big">發射許可：GO！</p>');
        beep(3, 1560);
        await tick(1000);
        V.play.innerHTML = '';
      })();
    }
    /** 2026-12-23 家長：發射這段不用一直按「好」——台詞自己帶過（照字數停一下），孩子只要點 GO、按發射鈕。
     *  2026-12-27 家長：停留太久 → 每句約少 1／3，點畫面可以直接換下一句 */
    function autoLine(L) { return Object.assign({}, L, { passive: true, tap: true, auto: launchFast() ? 60 : Math.min(2800, 800 + 100 * String(L.text || '').length) }); }
    /** 洛洛的無線電台詞（前後各一聲嗶） */
    function radio(text) { return line({ who: '洛洛（無線電）', img: FIRE_NPC.loloHappy, radio: true }, text); }
    /** 啟動發射程序：點透明保護蓋 → 長按發射鈕 2 秒（伊格尼也伸手按下）；放開會停住 */
    function launchButton(V) {
      return new Promise(function (resolve) {
        var need = launchFast() ? 150 : 2000;
        V.say('👆 先點透明的安全保護蓋，把它掀開！');
        V.play.innerHTML = '<button type="button" class="f6-lid" data-testid="f6-lid" aria-label="安全保護蓋"></button>' +
          '<button type="button" class="f6-fire" data-testid="f6-fire" aria-label="長按發射鈕" hidden><i class="f6-ring"></i></button><i class="f6-hand" aria-hidden="true">✋</i>';
        var lid = V.play.querySelector('.f6-lid'), btn = V.play.querySelector('.f6-fire'), ring = btn.querySelector('.f6-ring'), hand = V.play.querySelector('.f6-hand');
        var held = 0, t0 = 0, raf = 0, done = false;
        lid.onclick = function () {
          lid.onclick = null; lid.classList.add('open'); beep(1, 600);
          setTimeout(function () { btn.hidden = false; V.say('👆 長按紅色發射鈕 2 秒！'); }, A.reduceMotion ? 50 : 500);
        };
        function step() {
          if (!t0 || done) return;
          var p = Math.min(1, (held + performance.now() - t0) / need);
          ring.style.setProperty('--p', p.toFixed(3));
          if (p > 0.3) hand.classList.add('on');
          if (p >= 1) {
            done = true; t0 = 0; btn.classList.add('full'); beep(2, 1560);
            V.say('');
            setTimeout(function () { V.play.innerHTML = ''; resolve(); }, A.reduceMotion ? 200 : 700);
            return;
          }
          raf = requestAnimationFrame(step);
        }
        btn.addEventListener('pointerdown', function (e) {
          if (done) return;
          e.preventDefault(); t0 = performance.now(); btn.classList.add('down'); V.say('按住……按住……');
          try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能按 */ }
          raf = requestAnimationFrame(step);
        });
        function up() {
          if (!t0 || done) return;
          held += performance.now() - t0; t0 = 0; cancelAnimationFrame(raf); btn.classList.remove('down');
          V.say('要一直按住喔！');
        }
        btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
        btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      });
    }
    var COUNT_SAY = ['升空', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    async function fireLaunch(child) {
      var p = store.getPlayer(child.id), me = WHO.me(child), lolo = WHO.lolo, ig = WHO.igni, mis = WHO.mis, otis = WHO.otis;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var replay = !!(p.fire && p.fire.launched);
      // 2026-12-22 載入畫面：開頭 4 張圖＋發射影片 rocket 一起等
      var wantRocket = !!(window.CGPVideo && CGPVideo.can() && (child.preview || !store.videoSeen(child.id, 'rocket')));
      await A.loadWait(BATCH6_LAUNCH.slice(0, 4), { child: child, island: 'fire', videos: wantRocket ? ['rocket'] : [] });
      A.preloadImages(BATCH6_LAUNCH, 15000);
      var V = sceneStage(B6.pad, '第 100 格安全發射'), stand = true, teleTimer = 0;
      V.el.classList.add('fire-launch');
      var scene = V.el.querySelector('#fs5-scene');
      V.pad.insertAdjacentHTML('beforeend', '<div class="f6-hud" id="f6-hud" hidden><img src="' + B6.patch + '" alt="火島任務徽章" draggable="false"><b id="f6-clock" data-testid="f6-clock">T−00:00:30</b><span id="f6-tele"></span></div>');
      V.pad.insertAdjacentHTML('beforeend', '<div class="f6-big" id="f6-big" hidden><b></b><small>大聲一起數！</small></div>');   // 2026-12-06 家長：倒數移到場景下方中間，不擋發射畫面
      scene.appendChild(V.play);
      var clock = V.el.querySelector('#f6-clock'), tele = V.el.querySelector('#f6-tele'), big = V.el.querySelector('#f6-big');
      function talk(arr) {
        return A.talkSeq(arr.map(function (L) {
          return Object.assign({}, L, { onShow: function () {
            V.right(stand && IGNI_IMGS.indexOf(L.img) >= 0 ? L.img : null);
            V.left(stand && (L.img === B5.otisTalk || L.img === B5.otisSmile) ? L.img : null);
            if (L.radio) beep(2);
          } });
        })).then(function (v) { if (arr.some(function (L) { return L.radio; })) beep(2); return v; });
      }
      function talkAuto(arr) { return talk(arr.map(autoLine)); }   // 2026-12-23 家長：發射許可、倒數、升空影片這幾段的台詞自己帶過
      var skip = false, ev = null;
      try {
        skip = replay && await askSkip('要再看一次發射前的對話嗎？（檢查和發射照玩）');
        // A｜奧提斯送行＋古老石門碎片
        if (!skip) {
          await sleep(A.reduceMotion ? 100 : 500);
          await talk([narr('（發射台前，大家都站在黃色安全線後面）')]);
          V.flash();
          await talk([narr('（石門的光一閃，奧提斯爺爺也來送行了）'), line(otis('Talk'), '伊格尼，你肯面對自己犯的錯，'), line(otis('Talk'), '還一步一步把弄壞的東西修好。'),
            line(otis('Smile'), '這份勇氣，真的很了不起。'), line(otis('Smile'), '這是祖傳石門的碎片，送你們一人一塊。'), line(otis('Smile'), '想念火島的時候，就握著石門碎片吧。')]);
        }
        var gotShard = child.preview ? !replay : store.fireGetShard(child.id);
        if (gotShard || !skip) {
          V.left(null); V.right(null);
          await stageCard(V, '<img class="f6-shard" src="' + B6.shard + '" alt="" draggable="false"><h2>' + (gotShard ? '得到 🪨 古老石門碎片' : '🪨 古老石門碎片') + '</h2><p class="muted small">' + (gotShard ? '放進背包了（紀念品）' : '石門碎片已經在背包裡了') + '</p>', '收下', 'f6-shard-card');
        }
        if (!skip) {
          await talk([line(ig('sorry', true), '謝謝奧提斯爺爺，我會好好珍惜。'), line(me, '謝謝爺爺！我會一直帶在身上。'), line(mis('Happy'), '伊格尼，你說到做到。去吧，去看看你的火星。')]);
          // B｜登上火箭
          await talk([line(ig('sorry', true), '謝謝大家。一開始我只想著火箭，傷害了大家。'), line(ig('calm', true), '你願意和我一起坐火箭，飛去火星嗎？'), line(me, '好！我們一起出發！')]);
          await V.bg(B6.control, 600);
          await talk([line(lolo('Happy'), '那我來當發射指揮官！我會在控制中心看著你們。')]);
          await V.bg(B6.cockpit, 600);
          await talk([narr('（伊格尼和我坐進火箭，扣好安全帶；洛洛戴上耳機）')]);
        }
        V.el.querySelector('#f6-hud').hidden = false; V.right(null); V.left(null);
        await V.bg(B6.control, skip ? 0 : 600);
        stand = false;
        await talkAuto([radio('這裡是控制中心！開始發射許可確認！')]);
        await goNoGo(V, talk);
        await talkAuto([radio('全部 GO！發射許可：通過！')]);
        await V.bg(B6.cockpit, 500);   // 2026-12-06 家長：座艙圖上不再站伊格尼（他坐在座位上）
        await talkAuto([line(ig('calm', true), '準備好了嗎？讓我們一起開始倒數！')]);
        await V.bg(B6.console, 500);
        await launchButton(V);
        // 2026-12-22 AI 短影片 V3（docs/VIDEO_PLAN.md V3 定案表）：從倒數 10 秒開始播，分段停在 15.2、17.2 秒和最後一格。
        // 每個孩子自動播 1 次（家長試玩每次都播）；底下的圖照樣每一步都換好，影片不能播、按略過就直接看到原本的圖。
        var rv = window.CGPVideo && CGPVideo.can() && (child.preview || !store.videoSeen(child.id, 'rocket'))
          ? CGPVideo.open('rocket', { host: scene, cls: 'f6-film', sound: !A.soundOn || A.soundOn(), onSkip: function () { setTimeout(function () { rv.close(); }, 0); } }) : null;   // 先藏著載入，倒數開始才出現
        var film = function () { return !!rv && !rv.skipped() && !!rv.el.parentNode; };
        await talkAuto([radio('自動發射程序啟動！最後十秒——大家一起數！')]);
        if (rv && !(await rv.ready)) rv = null;
        var seg = null;
        if (rv) {
          if (!child.preview) store.markVideoSeen(child.id, 'rocket');
          rv.el.classList.add('on');
          seg = rv.playTo(null);   // 2026-12-23 家長：影片 20 秒一口氣播完不停住，台詞用字幕帶過
        }
        // C-1｜最後 10 秒（每秒一個鏡頭）
        var SHOT = [B6.liftoff, B6.low, B6.white, B6.ignite, B6.cockpit, B6.cockpit, B6.water, B6.water, B6.wide, B6.wide, B6.console];
        V.el.classList.add('counting');
        for (var n = 10; n >= 0; n--) {
          V.bg(SHOT[n]);
          scene.classList.toggle('push', n === 8 || n === 6);
          V.el.setAttribute('data-count', n);
          clock.textContent = 'T−00:00:' + pad2(n);
          big.hidden = false; big.classList.toggle('red', n <= 3);
          big.querySelector('b').textContent = n === 0 ? '升空！' : n;
          big.querySelector('small').hidden = n === 0;
          big.classList.remove('pop'); void big.offsetWidth; big.classList.add('pop');
          V.say('📻 洛洛：「' + (n === 0 ? '三、二、一——升空！' : COUNT_SAY[n] + '！') + '」');
          beep(1, n <= 3 ? 1760 : 1320);
          if (!film()) { if (n === 3) rumble(0.5, 0.6); else if (n === 2) rumble(0.8, 0.6); else if (n === 1) rumble(1, 0.5); }   // 有影片：引擎聲用影片的，App 只留倒數嗶聲
          if (n === 4 || n === 1 || n === 0) V.shake();
          buzz(n === 0 ? [300, 80, 500] : n <= 3 ? [90 + (3 - n) * 40] : [35]);   // 2026-12-06 家長：發射過程手機震動
          if (n === 2 && !A.reduceMotion && !film()) V.flash();   // 影片點火會慢慢變亮，不再白光一閃
          await tick(1000);
        }
        big.hidden = true; V.say(''); scene.classList.remove('push');
        // C-2｜升空之後：T＋時鐘、高度、速度一直變大
        var tPlus = 0;
        teleTimer = setInterval(function () {
          tPlus += 0.25;
          var s = Math.floor(tPlus), alt = tPlus * tPlus * 0.06, spd = Math.round(tPlus * 95);
          clock.textContent = 'T＋00:' + pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
          tele.textContent = '高度 ' + alt.toFixed(1) + ' 公里・速度 ' + spd + ' 公里/時';
        }, 250);
        if (!film()) rumble(0.7, 2);
        var L_UP = radio('LIFTOFF！火箭成功升空！'), L_TOWER = radio('火箭已經離開發射塔！'), L_GO = line(ig('calm', true), '出發——飛向火星！'),
          L_WAVE = narr('（地面上，大家用力揮手，咚咚開心地跳起來）'), L_CLOUD = narr('（火箭穿過雲層，越飛越遠……）');
        if (film()) {
          // 2026-12-23 家長：影片不停住，升空後的台詞照影片時間當字幕換句（拿掉「震動好大」「通過最用力的那一段」2 句）
          V.bg(B6.sky);   // 影片播完（或略過）後底下的圖
          if (!skip) {
            var CAPS = [[11, L_UP], [13, L_TOWER], [15, L_GO], [16.8, L_WAVE], [18.6, L_CLOUD]];
            var capOff = function () { var o = document.getElementById('water-talk'); if (o) o.remove(); };
            var until = function (t) { return new Promise(function (r) { (function chk() { if (!film() || rv.video.ended || rv.video.currentTime >= t) r(); else setTimeout(chk, 60); })(); }); };
            for (var ci = 0; ci < CAPS.length && film(); ci++) {
              await until(CAPS[ci][0]);
              if (!film()) break;
              capOff(); talk([Object.assign({}, CAPS[ci][1], { passive: true })]);   // 字幕：不用按、一直顯示到換下一句
            }
            await seg;
            if (film()) await tick(1200);   // 停在最後一格，讓孩子看完最後一句
            capOff();
          } else await seg;
          if (rv) rv.el.classList.remove('on');
        } else {
          await V.bg(B6.farZoom, 600);   // 2026-12-06 家長：升空用放大版（截掉前景平台，強調火箭升空）
          if (!skip) {
            await talkAuto([L_UP, L_TOWER, L_GO]);
            rumble(0.3, 2);
            await V.bg(B6.far, 600);   // 2026-12-06 家長：揮手時火箭已經在天上
            await talkAuto([L_WAVE]);
            rumble(0.15, 2);
            await V.bg(B6.sky, 900);
            await talkAuto([L_CLOUD]);
          } else { await tick(1500); rumble(0.15, 1.5); await V.bg(B6.sky, 900); await tick(1500); }
        }
        if (!skip) {   // 座艙＋導航螢幕（「航線偏了」是下一段的伏筆）：靜態圖，台詞自己帶過
          await V.bg(B6.cockpit, 600);
          await talkAuto([line(ig('calm', true), '有夢想很好，可是照顧別人也一樣重要。'), line(me, '冷靜下來、大家一起合作，就做得到！')]);
          V.play.innerHTML = '<div class="f6-nav" data-testid="f6-nav"><b>導航螢幕</b><svg viewBox="0 0 200 120" aria-hidden="true"><path d="M20 100 Q100 20 180 30" class="f6-route"></path>' +
            '<g class="f6-arrow" transform="translate(112 52) rotate(-38)"><path d="M-10 -6 L10 0 L-10 6 Z"></path></g></svg></div>';
          await talkAuto([narr('（座艙的導航螢幕上，火箭的小箭頭好像偏了一點點）'), line(ig('calm', true), '咦？航線好像有一點點偏……應該沒關係吧？')]);
          V.play.innerHTML = '';
          await V.bg(B6.sky, 900);
        }
        if (rv) rv.close();
        rumble(0, 1.5);
        clearInterval(teleTimer); teleTimer = 0;
        V.right(null); V.left(null);
        await stageCard(V, '<h2>🚀 火箭會飛到哪裡呢？</h2><p class="muted small">（待續）</p>', '繼續', 'f6-tbc');
        ev = child.preview ? { clear: { first: !replay, next: '金島', island: 'fire' } } : store.finishFireLaunch(child.id);
      } finally { clearInterval(teleTimer); rumble(0, 0.3); if (rv) rv.close(); V.close(); }
      if (child.replay) return;   // 逐格重玩：演到火箭升空；通關由走到第 100 格的一般流程處理
      await fireClearCard(child, ev);
    }
    /** 火島通關卡片（沿用三座島共用的通關卡） */
    function fireClearCard(child, ev) {
      return new Promise(function (resolve) {
        var el = document.createElement('div');
        el.className = 'clear-screen'; el.id = 'clear-screen';
        el.innerHTML = '<div class="confetti" aria-hidden="true">' + new Array(25).join('<i></i>') + '</div>' +
          A.islandCard({ testid: 'fire-end-card', badge: A.BADGE_IMG.fireClear1, title: '火島冒險完成！', quote: '「火箭飛上天了，<br>大家一起合作，就做得到！」',
            first: ev.clear.first, chest: 1, chestName: '神祕寶箱', ach: '火島通關', soon: false,
            next: '下次出發會前往「' + esc(ev.clear.next || '金島') + '」！', ok: 'data-fire-ok' });
        document.body.appendChild(el);
        el.querySelector('[data-fire-ok]').onclick = function () {
          el.remove(); render();
          if (!child.preview && A.announceAchievements) A.announceAchievements(child.id, ['fireClear1']);   // 卡片已列出「火島通關」，劇場不重複
          resolve();
        };
      });
    }

    /** 2026-12-12 第 97 格四島之旅：火島頁、水島頁會用到的圖（潛水艇、章魚、深海；不放 SHELL） */
    var TP2 = { sub: 'images/earth/trip/sub_big.webp', open: 'images/earth/trip/sub_claw_open.webp', shut: 'images/earth/trip/sub_claw_shut.webp',
      peek: 'images/earth/trip/octo_peek.webp', found: 'images/earth/trip/octo_found.webp', caught: 'images/earth/trip/octo_caught.webp', ink: 'images/earth/trip/ink_cloud.webp',
      sea: 'images/earth/trip/deep_sea_bg.webp', harbor: 'images/earth/trip/fire_harbor.webp',
      lava: 'images/earth/trip/lava_river.webp',   // 家長 12-13：目標食材格已經離開奧提斯家，到岩漿河邊（娃娃機背景 lava_claw_bg 上半部裁切）
      dive: 'images/earth/trip/sub_dive.webp', window: 'images/earth/trip/sub_window.webp',   // 2026-12-13 火島 → 水島換島：潛水艇下潛、從圓窗看出去（窗外由程式變暗）
      exit: 'images/earth/trip/water_start.webp',   // 家長 12-13：浮出水面不能在樹洞裡 → 水島地圖第 0 格（樹洞滑梯出口的大木頭＋木棧板）裁切
      // 章魚躲的地方（深海背景的 %）：每隻 [第一次躲的地方, 噴墨後換的地方]；每局隨機挑 2 組
      pairs: [[[17, 56], [80, 61]], [[44, 63], [89, 88]], [[12, 26], [68, 60]], [[8, 75], [77, 49]]],
      light: 0.2 };   // 探照燈照亮的半徑＝畫面寬度的 20%
    /** 2026-12-13 尋寶書木島頁的圖（docs/earth/EARTH_TRIP_ART_PROMPTS.md 第 3 天；不放 SHELL）。座標是場景圖的 % */
    var TP3 = { hole: 'images/earth/trip/wood_hole.webp', stick: 'images/earth/trip/magic_stick.webp', nest: 'images/earth/trip/hazel_nest.webp',
      sq: 'images/wood/leaf_squirrel.webp', sqNuts: 'images/earth/trip/squirrel_hazel.webp', nuts: 'images/earth/trip/hazelnuts.webp',
      chest: 'images/earth/trip/canopy_chest.webp', open: 'images/earth/trip/canopy_open.webp', tree: 'images/earth/trip/wood_exit.webp',   // 爬到樹洞頂：往上的樹根隧道（家長 12-13：照木島頁地圖，第 7 格隧道出口＝松鼠窩）
      tunnel: [1, 2, 3, 4, 5].map(function (n) { return 'images/earth/trip/gold_tunnel' + n + '.webp'; }),
      hang: [[14, 23], [43, 24], [85, 18], [93, 58]],   // 榛果樹窩：樹上一串一串的榛果
      LEVELS: 12, SAVE_AT: 6 };   // 爬樹洞故事版 12 層，第 6 層存檔（家長 12-13）
    /** 2026-12-14 尋寶書金島頁的圖（docs/earth/EARTH_GOLD_PAGE_PLAN.md；不放 SHELL）。幫小齒起床的圖在 js/wake.js */
    var TP4 = { mine: 'images/earth/trip/gold_mine_exit.webp', dad: 'images/gold/technician2.webp', pilot: 'images/gold/pilot2.webp',
      house: 'images/earth/trip/gear_house_front.webp', field: 'images/earth/trip/gold_airfield.webp', land: 'images/earth/trip/earth_resto_land.webp',   // 2026-12-14 家長：金島小機場、降落在土島綠洲餐廳旁（H 組）
      fly: 'images/earth/trip/gold_to_earth_fly.webp',   // 12-15 家長新圖：金島飛回土島（原本沿用金島 → 木島的 flight/fly）
      tea: 'images/earth/trip/wk_gold_teabag2.webp', pearls: 'images/earth/trip/wk_gold_pearls.webp',
      xl: 'images/earth/npc/xiaoli_smile.webp', xlHope: 'images/earth/npc/xiaoli_hope.webp', lemo: 'images/earth/npc/lemo_wave.webp' };
    /**
     * 2026-12-13 開幕大餐尋寶書（docs/earth/EARTH_TRIP_BOOK_SPEC.md）：書上走到哪一格，演哪一段（原本的第 1、2 天拆開）。
     * part：fireArrive 碎片發光 → 傳送到奧提斯家的祖傳石門／fireTarget 目標食材格娃娃機夾火山岩板／
     *       fireEnd 第 15 格港口的潛水艇 → 下潛 → 圓窗外越來越暗 → 深海／waterTarget 目標食材格探照燈抓 2 隻章魚／waterEnd 第 15 格浮出水面（水島第 0 格岸邊）
     *       woodArrive 木島頁開場：滑梯太滑 → 小樹洞口拿魔法木棍 → 爬樹洞 12 層（js/climb.js）／woodTarget 目標食材格松鼠和榛果／
     *       woodEnd 第 15 格樹冠頂層的神祕寶箱 → 打開是往下的階梯 → 金色魔法隧道 5 張
     * o.fromBg＝出發時的背景（fireArrive 用）。回傳 true＝演完。
     */
    async function tripPart(child, part, o) {
      o = o || {};
      var me = WHO.me(child), ig = WHO.igni, otis = WHO.otis;
      var narr = function (text) { return line({ who: '', img: '' }, text); };
      var BG = { fireArrive: o.fromBg || B5.gateGlow, fireTarget: TP2.lava, fireEnd: TP2.harbor, waterTarget: TP2.window, waterEnd: TP2.sea,
        woodArrive: TP3.hole, woodTarget: TP3.nest, woodEnd: TP3.chest, goldArrive: TP4.mine, goldTarget: TP4.house, goldEnd: TP4.field, teaOpen: TP5.bg, teaEnd: TP5.bg };
      if (!BG[part]) return false;
      var V = sceneStage(BG[part], '開幕大餐尋寶書');
      V.el.classList.add('trip-part', 'trip-' + part);
      if (part === 'fireArrive') V.el.classList.add('trip-day1');
      function talk(arr) { return standTalk(V, arr); }
      function seaTalk(arr) { V.right(null); return talkSeq(arr); }   // 家長 12-13：伊格尼在潛水艇裡，深海裡不站出來
      function subAt(cls) { V.play.innerHTML = '<img class="tp2-sub ' + cls + '" data-testid="tp2-sub" src="' + TP2.sub + '" alt="潛水艇" draggable="false">' + (cls === 'dock' ? '<i class="tp2-wake"></i>' : ''); }   // 停在港口：下半截在水裡（水面波紋）
      /** 家長 12-13：深海是暗的，只有潛水艇的探照燈照亮前面一小塊 */
      function gloom() { V.play.innerHTML = '<img class="tp2-sub deep" src="' + TP2.sub + '" alt="潛水艇" draggable="false"><i class="tp2-beam"></i><i class="tp2-gloom" data-testid="tp2-gloom"></i>'; }
      try {
        if (part === 'fireArrive') {
          // 口袋裡的碎片亮起來 → 按「點碎片，出發火島！」→ 倒數 3、2、1（家長 12-19）→ 光圈轉場
          await new Promise(function (r) {
            V.say('');
            V.play.innerHTML = '<button type="button" class="trip-shard" data-testid="trip-shard" aria-label="點碎片，出發火島！"><img src="' + B6.shard + '" alt="" draggable="false"><b class="trip-shard-go">👆 點碎片，出發火島！</b></button>';
            V.play.querySelector('button').onclick = function () { V.play.innerHTML = ''; r(); };
          });
          for (var cd = 3; cd >= 1; cd--) {
            V.play.innerHTML = '<div class="trip-count" data-testid="trip-count" aria-live="assertive">' + cd + '</div>';
            await sleep(900);   // 每個數字 0.9 秒
          }
          V.play.innerHTML = '';
          await ringWarp(V, function () { V.bg(B5.gateGlow); });
          await talk([narr('（光圈越轉越大……一眨眼，我站在火島的祖傳石門前）'), line(otis('Smile'), '哎呀，是你！碎片帶你回來了！'),
            line(ig('calm', true), child.name + '！你怎麼來了？我還在修導航呢！'), line(me, '土島要開餐廳，我們需要火島的火山岩板，用來做石板烤肉！'),
            line(ig('calm', true), '火山岩耐熱，拿來烤肉最適合了！走，我帶你去！')]);
        } else if (part === 'fireTarget') {
          await talk([line(ig('calm', true), child.name + '，火山岩板就漂在岩漿上，我們用娃娃機夾！')]);
          V.el.hidden = true;   // 娃娃機是全螢幕的，場景先藏起來
          await clawGame(child, { slab: true });
          V.el.hidden = false;
          await talk([line(ig('calm', true), '平平的、沒有裂痕，這幾塊最棒！'), line(me, '下一樣是……深海的章魚！可是要怎麼去深海呢？'),
            line(ig('calm', true), '嘿嘿，我正好有一艘潛水艇，停在港口！走到港口就出發！')]);
        } else if (part === 'fireEnd') {
          subAt('dock');
          await talk([line(ig('calm', true), '看！這就是我的潛水艇！'), line(me, '好酷！它可以潛到很深很深的地方嗎？'), line(ig('calm', true), '當然！下潛開始，抓穩囉！')]);
          V.right(null); V.play.innerHTML = '';
          await V.bg(TP2.dive, 700);
          V.play.innerHTML = '<div class="tp2-bubs" data-testid="tp2-dive"><i class="tp2-bub"></i><i class="tp2-bub b2"></i><i class="tp2-bub b3"></i></div>';
          await talkSeq([narr('（潛水艇咕嚕咕嚕，往海底沉下去……）')]);
          V.play.innerHTML = '';
          await V.bg(TP2.window, 700);
          V.play.innerHTML = '<i class="tp2-win" data-testid="tp2-window"></i>';   // 圓窗外越來越暗（窗中心約在畫面 50%／50%）
          var win = V.play.firstChild; void win.offsetWidth; win.classList.add('go');
          await sleep(A.reduceMotion ? 100 : 3200);
          await talkSeq([narr('（窗外越來越暗……什麼都看不見了）')]);
          // 家長 12-15：窗外暗下來就翻到水島頁；水島頁一路在潛水艇艙裡（沿路從圓窗看出去），走到章魚格才換深海場景
        } else if (part === 'waterTarget') {
          V.play.innerHTML = '<i class="tp2-win" data-testid="tp2-window"></i>';   // 還在艙裡，窗外暗暗的
          await seaTalk([line(ig('calm', true), '到深海了！章魚就住在這附近。'), line(me, '從窗戶看出去好暗喔……要打開探照燈才找得到！')]);
          gloom();   // 打開探照燈：換成深海場景
          await V.bg(TP2.sea, 900);
          await seaTalk([line(ig('calm', true), child.name + '，探照燈打開了！章魚很會躲，仔細找找看。')]);
          await octoHunt(V, child, 0);
          gloom();
          await seaTalk([line(me, '抓到了！章魚燒的材料有了！'), line(ig('calm', true), '好，往上浮，回到水面去！')]);
        } else if (part === 'waterEnd') {
          // 浮出水面：停在水島第 0 格，木島樹洞滑梯出口旁邊的海面上
          gloom(); void V.play.offsetWidth;
          V.play.classList.add('tp2-up');   // 往上浮：黑暗慢慢退掉
          await V.bg(TP2.exit, 900);
          V.play.classList.remove('tp2-up');
          subAt('surface'); V.el.classList.add('tp2-land');   // 伊格尼站在左側的沙地上（家長 12-13：不站在水裡）
          await talk([narr('（潛水艇浮出海面，停在一個熟悉的岸邊）'), line(me, '這裡是……我從木島溜滑梯下來的地方！'),
            line(ig('calm', true), '我要回火島繼續修導航了。開幕那天見！'), line(me, '一言為定！')]);
        } else if (part === 'woodArrive') await woodArrive(V, child);
        else if (part === 'woodTarget') await woodTarget(V, child);
        else if (part === 'woodEnd') await woodEnd(V, child);
        else if (part === 'goldArrive') await goldArrive(V, child);
        else if (part === 'goldTarget') return await goldTarget(V, child);
        else if (part === 'goldEnd') await goldEnd(V, child);
        else if (part === 'teaOpen' || part === 'teaEnd') await teaPart(V, child, part);
        return true;
      } finally { V.close(); }
    }
    /* ---------- 2026-12-15 五島全通第 2 批：全通後的跨島路線過場（docs/earth/FIVE_ISLAND_CLEAR_SPEC.md 4-3；沿用尋寶書的圖，不放 SHELL） ---------- */
    var CROSS = { sub: { bg: TP2.harbor, label: '坐潛水艇去水島', cls: 'trip-fireEnd' }, climb: { bg: TP3.hole, label: '爬樹洞去木島', cls: 'trip-woodArrive' },
      canopy: { bg: TP3.chest, label: '樹冠的神祕寶箱', cls: 'trip-woodEnd' } };
    function crossAssets(way) {
      if (way === 'sub') return [TP2.harbor, TP2.sub, TP2.dive, TP2.window, TP2.sea, TP2.exit, IGNI.calm];
      if (way === 'climb') return [TP3.hole, TP3.tree].concat(window.CGPClimb ? window.CGPClimb.assets() : []);
      return [TP3.chest, TP3.open, TP3.sq, TP4.mine].concat(TP3.tunnel);
    }
    /**
     * way：sub（火島第 0 格 → 水島第 0 格）、climb（水島第 0 格爬樹洞 → 木島，全通後不演撿木棍）、canopy（木島第 100 格 → 金島第 0 格）。
     * sub、canopy 的換島資料在呼叫前就已寫入；climb 爬完才由 o.onTop() 寫入（中途離開還在水島第 0 格）。回傳 true＝演完
     */
    async function crossTrip(child, way, o) {
      o = o || {};
      var C = CROSS[way]; if (!C) return false;
      var me = WHO.me(child), ig = WHO.igni, narr = function (t) { return line({ who: '', img: '' }, t); };
      var V = sceneStage(C.bg, C.label);
      V.el.classList.add('trip-part', 'cross-trip', C.cls);
      V.el.setAttribute('data-testid', 'cross-' + way);
      try {
        if (way === 'sub') {
          V.play.innerHTML = '<img class="tp2-sub dock" data-testid="tp2-sub" src="' + TP2.sub + '" alt="潛水艇" draggable="false"><i class="tp2-wake"></i>';
          await standTalk(V, [line(ig('calm', true), child.name + '，要去水島嗎？坐我的潛水艇，一下子就到了！'), line(me, '好！出發！')]);
          V.right(null); V.play.innerHTML = '';
          await V.bg(TP2.dive, 700);
          V.play.innerHTML = '<div class="tp2-bubs" data-testid="tp2-dive"><i class="tp2-bub"></i><i class="tp2-bub b2"></i><i class="tp2-bub b3"></i></div>';
          await talkSeq([narr('（潛水艇咕嚕咕嚕，往海底沉下去……）')]);
          V.play.innerHTML = '';
          await V.bg(TP2.window, 700);
          V.play.innerHTML = '<i class="tp2-win" data-testid="tp2-window"></i>';
          var win = V.play.firstChild; void win.offsetWidth; win.classList.add('go');
          await sleep(A.reduceMotion || window.__cgpFastEnding ? 100 : 2400);
          V.el.classList.remove('trip-fireEnd');
          V.play.innerHTML = '<img class="tp2-sub deep" src="' + TP2.sub + '" alt="潛水艇" draggable="false"><i class="tp2-beam"></i><i class="tp2-gloom" data-testid="tp2-gloom"></i>';
          await V.bg(TP2.sea, 900);
          await talkSeq([narr('（探照燈照亮深海，小魚從窗外游過去……潛水艇慢慢往上浮）')]);
          void V.play.offsetWidth; V.play.classList.add('tp2-up');
          await V.bg(TP2.exit, 900);
          V.play.classList.remove('tp2-up');
          V.play.innerHTML = '<img class="tp2-sub surface" data-testid="tp2-sub" src="' + TP2.sub + '" alt="潛水艇" draggable="false">';
          V.el.classList.add('tp2-land');
          await standTalk(V, [narr('（潛水艇浮出海面，停在水島的岸邊）'), line(me, '到水島了！謝謝你，伊格尼！'), line(ig('calm', true), '想回火島的時候，再到火島起點的碼頭找我！')]);
        } else if (way === 'climb') {
          await talkSeq([narr('（大樹幹的洞口旁，插著一支發光的魔法木棍）'), line(me, '拿起魔法木棍，爬樹洞去木島！')]);
          if (!window.CGPClimb) return false;
          V.el.hidden = true;   // 爬樹洞是全螢幕的，場景先藏起來
          var r = await window.CGPClimb.play({ levels: window.__cgpClimbLevels || TP3.LEVELS, kidImg: me.img, name: child.name, reduceMotion: A.reduceMotion, sound: !A.soundOn || A.soundOn(),
            firstFail: function (kind) { return kind === 'short' ? '太短了……沒關係，再試一次，長一點點！' : '太長了……沒關係，再試一次，短一點點！'; } });
          var got = o.onTop ? o.onTop(r) : null;   // 爬到頂：換到木島第 0 格（給星由 store 判斷）
          V.el.hidden = false;
          await V.bg(TP3.tree, 700);
          await talkSeq([narr('（爬上最上面的平台，樹根隧道上面有光……）'), line(me, '鑽出去就是木島了！')]);
          if (got && got.stars) await stageCard(V, '<h2>🪵 爬到頂了！</h2><p>今天第一次爬樹洞成功！</p><p><b>⭐ +' + got.stars + ' 能量星星</b></p>', '好！', 'cross-climb-star');
        } else if (way === 'canopy') {
          V.el.classList.add('tp3-sq');
          V.play.innerHTML = '<i class="tp3-isle" data-testid="tp3-isle"></i>';
          await woodTalk(V, [narr('（樹冠頂層的神祕寶箱又在發光了）'), line(SQ, '吱！（拍拍寶箱，又指向遠方海上的金島）'), line(me, '要從這裡去金島嗎？好！')]);
          await tapOn(V, '<button type="button" class="tp3-chest" data-testid="tp3-chest" aria-label="發光的神祕寶箱"></button>', '👆 點發光的寶箱，打開看看！');
          V.flash();
          await V.bg(TP3.open, 700);
          await woodTalk(V, [narr('（往下的金色階梯又出現了）'), line(SQ, '吱吱！（揮揮手）'), line(me, '謝謝你，小松鼠！')]);
          V.left(null);
          V.el.hidden = true;
          await goldTunnel();
          V.el.hidden = false;
          V.el.classList.remove('tp3-sq');
          await V.bg(TP4.mine);
          V.flash();
          await talkSeq([narr('（隧道盡頭的光越來越亮……我從礦洞裡走了出來）'), line(me, '這裡是金島的起點！')]);
        }
        return true;
      } finally { V.close(); }
    }
    /* ---------- 2026-12-13 尋寶書木島頁（docs/earth/EARTH_TRIP_FINALE_SPEC.md 第四節、EARTH_TRIP_BOOK_SPEC.md 第三節） ---------- */
    var SQ = { who: '小松鼠', img: TP3.sq };
    /** 木島的對話：松鼠說話時站在左邊 */
    function woodTalk(V, arr) {
      return talkSeq(arr.map(function (L) {
        return Object.assign({}, L, { onShow: function () { V.right(null); if (L.img === TP3.sq || L.img === TP3.sqNuts) V.left(L.img); } });
      }));
    }
    /** 點場景上發光的東西才繼續 */
    function tapOn(V, html, msg) {
      return new Promise(function (r) {
        V.say(msg); V.play.innerHTML = html;
        V.play.querySelector('button').onclick = function () { V.play.innerHTML = ''; V.say(''); r(); };
      });
    }
    /** 木島頁開場（第 0 格）：存檔點 tripStep ① 拿到木棍 ② 爬到第 6 層；爬完歸零 */
    async function woodArrive(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); };
      var step = child.preview ? 0 : (store.getPlayer(child.id).earth.tripStep || 0);
      function setStep(n) { step = n; if (!child.preview) store.setTripStep(child.id, n); }
      if (step < 1) {
        await woodTalk(V, [narr('（要回木島去找榛果了！）'), line(me, '樹洞滑梯好滑，爬不上去……'),
          narr('（旁邊的大樹根下面，有一扇小小的樹洞門）'), line(me, '咦？門口的沙地上，插著一支在發光的木棍！')]);
        await tapOn(V, '<button type="button" class="tp3-stick" data-testid="tp3-stick" aria-label="發光的木棍"></button>', '👆 點發光的木棍，把它拿起來！');
        V.play.innerHTML = '<div class="tp3-card" data-testid="tp3-stick-card"><img src="' + TP3.stick + '" alt="魔法木棍" draggable="false"></div>';
        V.say('🪄 拿到魔法木棍！');
        await sleep(A.reduceMotion ? 100 : 1400);
        V.play.innerHTML = ''; V.say('');
        await woodTalk(V, [line(me, '這支木棍會變長耶！'), narr('（小樹洞裡面，是一條往上的樹洞直井，一層一層都有平台）'), line(me, '用木棍搭到上面的平台，一層一層爬上去吧！')]);
        setStep(1);
      } else await woodTalk(V, [line(me, step >= 2 ? '上次爬到一半了，接著往上爬！' : '拿著魔法木棍，爬樹洞回木島！')]);
      if (!window.CGPClimb) return;
      V.el.hidden = true;   // 爬樹洞是全螢幕的，場景先藏起來
      await window.CGPClimb.play({ levels: TP3.LEVELS, from: step >= 2 ? TP3.SAVE_AT : 0, kidImg: me.img, name: child.name, reduceMotion: A.reduceMotion, sound: !A.soundOn || A.soundOn(),
        onLevel: function (k) { if (k === TP3.SAVE_AT) setStep(2); },
        firstFail: function (kind) { return kind === 'short' ? '太短了……沒關係，再試一次，長一點點！' : '太長了……沒關係，再試一次，短一點點！'; } });
      V.el.hidden = false;
      await V.bg(TP3.tree, 700);
      await woodTalk(V, [narr('（爬上最上面的平台，前面是一條往上的樹根隧道）'), line(me, '隧道上面有光！榛果應該就在上面！')]);
      setStep(0);
    }
    /** 目標食材格（第 7 格）：松鼠的榛果樹窩，原來魔法木棍是松鼠放的；幫忙摘 4 串榛果 */
    async function woodTarget(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); };
      V.el.classList.add('tp3-sq');
      await woodTalk(V, [narr('（樹枝上堆著一小堆榛果，樹洞裡探出一顆毛茸茸的頭）'), line(SQ, '吱吱！'), line(me, '是在落葉堆裡找松果的小松鼠！'),
        line(SQ, '吱！（指指我手上的魔法木棍）木棍好用吧？'), line(me, '原來魔法木棍是你放在樹洞口的！謝謝你！'),
        line(me, '小莉要做開幕大餐的榛果點心，可以分我一些榛果嗎？'), line(SQ, '吱吱！（指指樹上一串一串的榛果）')]);
      await new Promise(function (r) {
        var left = TP3.hang.length;
        V.say('👆 幫小松鼠摘榛果！點樹上發光的榛果（還有 ' + left + ' 串）');
        V.play.innerHTML = TP3.hang.map(function (q, i) { return '<button type="button" class="tp3-nut" data-testid="tp3-nut" data-i="' + i + '" aria-label="一串榛果" style="left:' + q[0] + '%;top:' + q[1] + '%"></button>'; }).join('');
        V.play.onclick = function (e) {
          var b = e.target.closest('.tp3-nut');
          if (!b || b.classList.contains('got')) return;
          b.classList.add('got'); left--;
          V.say(left ? '🌰 摘到了！還有 ' + left + ' 串' : '🌰 全部摘好了！');
          if (!left) { V.play.onclick = null; setTimeout(function () { V.play.innerHTML = ''; V.say(''); r(); }, A.reduceMotion ? 100 : 700); }
        };
      });
      await woodTalk(V, [narr('（松鼠把榛果全部抱過來，變成好大一把！）'), line({ who: '小松鼠', img: TP3.sqNuts }, '吱吱！（全部都給你！）'),
        line(me, '好多榛果！森林榛果蛋糕的材料有了！'), line({ who: '小松鼠', img: TP3.sqNuts }, '吱！（往樹頂指一指）'), line(me, '樹頂上有什麼嗎？我們上去看看！')]);
    }
    /** 第 15 格：樹冠頂層的神祕寶箱（發光、松鼠指向金島）→ 打開是往下的階梯 → 金色魔法隧道 5 張 */
    async function woodEnd(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); };
      V.el.classList.add('tp3-sq');
      await woodTalk(V, [narr('（越爬越高……爬到了樹冠的最頂端）'), line(me, '咦？樹葉裡面藏著一個好大的寶箱！還在發光耶！')]);
      V.play.innerHTML = '<i class="tp3-isle" data-testid="tp3-isle"></i>';   // 遠方海上的金島（canopy_chest 約 93%, 32%）
      await woodTalk(V, [line(SQ, '吱！（拍拍寶箱，又指向遠方海上的金島）'), line(me, '那是金島！寶箱跟金島有關係嗎？')]);
      await tapOn(V, '<button type="button" class="tp3-chest" data-testid="tp3-chest" aria-label="發光的神祕寶箱"></button>', '👆 點發光的寶箱，打開看看！');
      V.flash();
      await V.bg(TP3.open, 700);
      await woodTalk(V, [narr('（寶箱裡沒有寶物，是一段往下的金色階梯！）'), line(me, '底下在發光……走下去看看！'), line(SQ, '吱吱！（揮揮手）'), line(me, '謝謝你，小松鼠！開幕那天見！')]);
      V.left(null);
      V.el.hidden = true;
      await goldTunnel();
      V.el.hidden = false;
    }
    /* ---------- 2026-12-14 尋寶書金島頁（docs/earth/EARTH_GOLD_PAGE_PLAN.md 第二～四節） ---------- */
    var DAD = { who: '小齒爸爸', img: TP4.dad }, AX = { who: '阿翔教官', img: TP4.pilot };
    /** 金島頁的對話：小齒爸爸、阿翔站右邊；小莉、萊莫站左邊（萊莫和小莉同時說話時萊莫站右邊） */
    function goldTalk(V, arr) {
      return talkSeq(arr.map(function (L) {
        return Object.assign({}, L, { onShow: function () {
          if (L.img === TP4.dad || L.img === TP4.pilot || L.img === TP4.lemo) V.right(L.img);
          else if (L.img === TP4.xl || L.img === TP4.xlHope) V.left(L.img);
        } });
      }));
    }
    /** 第 0 格：金色隧道盡頭的白光 → 從礦洞走出來，遇到正在修礦車的小齒爸爸 */
    async function goldArrive(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); };
      V.el.classList.add('tp4', 'tp4-mine');   // 小齒爸爸站在礦車軌道旁（家長 12-19）
      V.flash();
      await goldTalk(V, [narr('（隧道盡頭的光越來越亮……一眨眼，我從一個礦洞裡走了出來）'), line(me, '這裡是……金島！'),
        line(DAD, '咦？' + child.name + '！你怎麼會從礦洞裡跑出來？'), line(me, '小齒爸爸！我在找做珍珠奶茶的材料，土島的餐廳要開幕了！'),
        line(DAD, '珍珠奶茶？那要找小齒媽媽！她今天要做金礦紅茶包和黃金珍珠。'), line(DAD, '不過……小齒一定又在賴床了，媽媽一個人忙不過來。'),
        line(DAD, '我修好這台礦車就回家。你先沿著礦車軌道往前走，看到屋頂有大齒輪的房子，就是小齒家！'), line(me, '好！我先去小齒家幫忙！')]);
      V.right(null); V.el.classList.remove('tp4-mine');
    }
    /**
     * 第 10 格：幫小齒起床出門上學（js/wake.js）。存檔點 tripStep ① 看完開場 ② 刷完牙 ③ 穿好鞋 ④ 演完（還沒拿食材）；狀態存在 earth.wake。
     * 回傳 true＝演完（書接著給 ⭐3＋食材）、false＝沒演完。
     */
    async function goldTarget(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); }, real = !child.preview;
      V.el.classList.add('tp4');
      var p = real ? store.getPlayer(child.id) : null, step = real ? p.earth.tripStep || 0 : 0;
      if (step < 4) {
        if (!window.CGPWake) return false;
        await goldTalk(V, [narr(step ? '（回到小齒家，接著幫忙！）' : '（沿著礦車軌道走，前面有一間屋頂上有大齒輪的房子）'), line(me, step ? '小齒，我們接著準備！' : '就是這裡！小齒家！')]);
        V.el.hidden = true;   // 幫小齒起床是全螢幕的，場景先藏起來
        var r = await window.CGPWake.play({ name: child.name, kidImg: me.img, reduceMotion: A.reduceMotion, sound: !A.soundOn || A.soundOn(),
          from: Math.min(3, step), state: real ? p.earth.wake : null,
          onSave: function (k, st) { if (real) store.setWake(child.id, k, st); } });
        V.el.hidden = false;
        if (!r || r.end === 'error') return false;
        var out = { bonus: r.perfect ? 3 : 0 };
        if (real) { try { out = store.finishWake(child.id, r); } catch (err) { toast(err.message, 'neg'); return false; } }
        if (out.bonus) {
          await stageCard(V, '<h2>💛 耐心獎勵</h2><p>' + String(child.name).replace(/[&<>"]/g, '') + '一直很有耐心，沒有拖延，一次又一次換方法幫小齒。</p><p><b>⭐ +' + out.bonus + ' 能量星星</b></p>' + (real ? '' : '<p class="muted small">（試玩，不會存檔）</p>'), '好！', 'tp4-bonus');
          if (A.render) A.render();
        }
      }
      V.play.innerHTML = '<div class="tp4-gift" data-testid="tp4-gift"><div><img src="' + TP4.tea + '" alt="金礦紅茶包" draggable="false"><img src="' + TP4.pearls + '" alt="黃金珍珠" draggable="false"></div><p>🫖 金礦紅茶包和黃金珍珠</p></div>';
      await goldTalk(V, [line(me, '金礦紅茶包和黃金珍珠，拿到了！小莉一定會很開心！')]);
      V.play.innerHTML = '';
      return true;
    }
    /** 第 15 格：小機場，阿翔的專機 → 飛回土島 → 小莉、萊莫 */
    async function goldEnd(V, child) {
      var me = WHO.me(child), narr = function (t) { return line({ who: '', img: '' }, t); };
      V.el.classList.add('tp4', 'tp4-field');   // 阿翔站右下角，不擋住飛機
      await goldTalk(V, [narr('（小機場上停著一架熟悉的專機，螺旋槳慢慢轉了起來）'), line(AX, child.name + '！小莉說你在環島找食材，我來接你回土島！'),
        line(me, '阿翔教官！火山岩板、章魚、榛果，還有金礦紅茶包和黃金珍珠，全部拿到了！'), line(AX, '太厲害了！繫好安全帶，起飛囉！')]);
      V.right(null);
      V.el.hidden = true;
      await flyHome();
      V.el.hidden = false;
      V.el.classList.remove('tp4-field'); V.el.classList.add('tp4-land');   // 小莉、萊莫站在左右下角，不擋住餐廳和飛機
      await V.bg(TP4.land);
      await goldTalk(V, [line({ who: '小莉', img: TP4.xlHope }, child.name + '回來了！紅茶包和黃金珍珠……這下食材都到齊了！'),
        line({ who: '萊莫', img: TP4.lemo }, '尋寶書也走完了！真是一趟大冒險！'), line({ who: '小莉', img: TP4.xl }, '下一次，我們在餐廳廚房一起做黃金珍珠奶茶吧！')]);
      V.left(null); V.right(null);
    }
    /* ---------- 2026-12-14 第 5 天：綠洲餐廳做黃金珍珠奶茶的開場、收尾（docs/earth/EARTH_TEA_PLAN.md 第三節；做的過程在 js/tea.js） ---------- */
    var TP5 = { bg: 'images/earth/resto/resto_bg.webp', dish: 'images/earth/resto/dish_bubble_tea.webp', xl: 'images/earth/npc/xiaoli_smile.webp', xlTalk: 'images/earth/npc/xiaoli_talk.webp', xlHope: 'images/earth/npc/xiaoli_hope.webp', lemo: 'images/earth/npc/lemo_list.webp', lemoWave: 'images/earth/npc/lemo_wave.webp' };
    /** 小莉站左下、萊莫站右下（同降落在餐廳旁的位置） */
    function teaTalk(V, arr) {
      return talkSeq(arr.map(function (L) {
        return Object.assign({}, L, { onShow: function () { if (/xiaoli_/.test(L.img)) V.left(L.img); else if (/lemo_/.test(L.img)) V.right(L.img); } });
      }));
    }
    async function teaPart(V, child, part) {
      var narr = function (t) { return line({ who: '', img: '' }, t); }, XLs = function (k) { return { who: '小莉', img: TP5[k] }; }, LM = function (k) { return { who: '萊莫', img: TP5[k] }; };
      V.el.classList.add('tp4', 'tp4-land', 'tp5');
      V.left(TP5.xl); V.right(TP5.lemoWave);
      if (part === 'teaOpen') {
        V.play.innerHTML = '<div class="tp4-gift" data-testid="tp5-gift"><div><img src="' + TP4.tea + '" alt="金礦紅茶包" draggable="false"><img src="' + TP4.pearls + '" alt="黃金珍珠" draggable="false"></div></div>';
        await teaTalk(V, [line(XLs('xl'), child.name + '，你來了！金礦紅茶包和黃金珍珠都在這裡，我們來做黃金珍珠奶茶吧！'),
          line(LM('lemo'), '我來念食譜！一共 6 步：煮珍珠、泡茶、倒紅茶和牛奶、加珍珠和冰塊、封杯、清潔歸位。'),
          line(XLs('xlTalk'), '做完一步，記得在食譜上打勾喔！走，去廚房！')]);
      } else {
        V.play.innerHTML = '<div class="tp4-gift tp5-dish" data-testid="tp5-dish"><div><img src="' + TP5.dish + '" alt="黃金珍珠奶茶" draggable="false"></div></div>';
        await teaTalk(V, [narr('（一杯金黃色的珍珠奶茶放在桌上，冰塊叮叮噹噹）'),
          line(XLs('xl'), '（喝一口）哇！金礦紅茶好香，珍珠 QQ 的！' + child.name + '，你做得好棒！'),
          line(XLs('xlTalk'), '我照這個做法再多做一大壺，開幕那天大家一起喝！'),
          line(XLs('xlHope'), '（拿出開幕清單）火山岩板、深海章魚、榛果、黃金珍珠奶茶……清單全部打勾了！'),
          line(LM('lemoWave'), '太好了！我們終於可以準備正式開幕了！')]);
      }
      V.play.innerHTML = ''; V.left(null); V.right(null);
    }
    /** 專機過場（12-15 換新圖 gold_to_earth_fly：金島飛回土島；換島資料不變，只演出） */
    function flyHome() {
      return new Promise(function (res) {
        var fast = window.__cgpFastEnding ? 0.08 : 1, still = A.reduceMotion;
        var el = document.createElement('div');
        el.className = 'flight' + (still ? ' still' : ''); el.setAttribute('data-testid', 'tp4-flight');
        el.innerHTML = '<i class="fl-frame fl-fly" style="background-image:url(' + TP4.fly + ')"></i><p class="fl-msg" role="status">✈️ 專機起飛，飛回土島！</p>';
        document.body.appendChild(el);
        void el.offsetWidth; el.classList.add('go');
        setTimeout(function () {
          el.querySelector('.fl-msg').textContent = '☁️ 飛過雲海，土島就在前面……';
          setTimeout(function () { el.remove(); res(); }, (still ? 900 : 2600) * fast);
        }, (still ? 900 : 2600) * fast);
      });
    }
    /** 金色魔法隧道 5 張（直式 3:4）：一張接一張慢慢放大、淡入淡出，最後一片白金光 */
    function goldTunnel() {
      return new Promise(function (res) {
        var d = document.createElement('div'); d.className = 'tp3-tunnel'; d.setAttribute('data-testid', 'tp3-tunnel');
        d.innerHTML = '<div class="tt-box">' + TP3.tunnel.map(function (src, i) { return '<img src="' + src + '" alt="' + (i ? '' : '金色魔法隧道') + '" draggable="false">'; }).join('') + '<i class="tt-white"></i></div>';
        document.body.appendChild(d);
        var imgs = d.querySelectorAll('img'), step = A.reduceMotion ? 250 : 1900, i = 0;
        (function next() {
          if (i > 0) { imgs[i - 1].classList.add('off'); imgs[i - 1].classList.remove('on'); }   // 家長 12-15：上一張繼續往前放大淡出，不縮回去（原本有回彈感）
          if (i >= imgs.length) {
            d.querySelector('.tt-white').classList.add('on');
            setTimeout(function () { d.remove(); res(); }, A.reduceMotion ? 200 : 1300);
            return;
          }
          d.setAttribute('data-n', i + 1);
          void imgs[i].offsetWidth; imgs[i].classList.add('on'); i++;
          setTimeout(next, step);
        })();
      });
    }
    /** 深海找章魚：拖著潛水艇移動，探照燈照到章魚的觸手時按「夾！」（或點觸手）。每隻第一次噴墨躲開，換地方再找。 */
    function octoHunt(V, child, got, onFirst) {
      var pairs = TP2.pairs.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 2);
      var cur = got, phase = 0;   // phase：0 第一次躲的地方、1 噴墨後換的地方
      return new Promise(function (resolve) {
        V.say('👆 拖著潛水艇移動，探照燈照到章魚的觸手，按「夾！」');
        V.play.innerHTML = '<div class="tp2-hunt" data-testid="tp2-hunt"><img class="tp2-sea" src="' + TP2.sea + '" alt="" draggable="false">' +
          '<img class="tp2-octo" data-testid="tp2-octo" src="' + TP2.peek + '" alt="章魚的觸手" draggable="false">' +
          '<img class="tp2-ink" src="' + TP2.ink + '" alt="" draggable="false" hidden><img class="tp2-hold" src="' + TP2.caught + '" alt="" draggable="false" hidden>' +
          '<div class="tp2-dark"></div><div class="tp2-arm" hidden><i></i><img src="' + TP2.open + '" alt="" draggable="false"></div>' +
          '<img class="tp2-sub hunt" src="' + TP2.sub + '" alt="潛水艇" draggable="false"></div>';
        V.pad.innerHTML = '<div class="tp2-bar"><span class="party-count" data-testid="tp2-count">🐙 ' + cur + ' / 2</span>' +
          '<button type="button" class="btn small" data-testid="tp2-hint">💡 提示</button><button type="button" class="btn primary tp2-grab" data-testid="tp2-grab">🦾 夾！</button></div>';
        var box = V.play.querySelector('.tp2-hunt'), dark = box.querySelector('.tp2-dark'), sub = box.querySelector('.tp2-sub'), oc = box.querySelector('.tp2-octo');
        var arm = box.querySelector('.tp2-arm'), claw = arm.querySelector('img'), ink = box.querySelector('.tp2-ink'), hold = box.querySelector('.tp2-hold');
        var lx = 50, ly = 30, dir = 1, busy = false, boost = 1, dragging = false, px = null;
        function spot() { return pairs[cur][phase]; }
        function W() { return box.clientWidth; }
        function H() { return box.clientHeight; }
        function r() { return W() * TP2.light * boost; }
        function subPos() { return { x: lx / 100 * W() - dir * r() * 1.05, y: ly / 100 * H() + r() * 0.12 }; }
        function nose() { var s = subPos(), sw = W() * 0.24; return { x: s.x + dir * sw * 0.42, y: s.y + sw * 0.12 }; }
        function place() {
          var x = lx / 100 * W(), y = ly / 100 * H(), R = r(), s = subPos();
          dark.style.background = 'radial-gradient(circle at ' + x + 'px ' + y + 'px, rgba(4,12,34,0) 0, rgba(4,12,34,0) ' + (R * .55) + 'px, rgba(4,12,34,.4) ' + (R * .85) + 'px, rgba(4,12,34,.8) ' + (R * 1.1) + 'px, rgba(4,12,34,.97) ' + (R * 1.35) + 'px)';
          sub.style.left = s.x + 'px'; sub.style.top = s.y + 'px'; sub.style.transform = 'translate(-50%,-50%)' + (dir < 0 ? ' scaleX(-1)' : '');
          box.setAttribute('data-lit', lit() ? '1' : '0'); box.setAttribute('data-light', Math.round(lx) + ',' + Math.round(ly));
        }
        function hideAt() { var p = spot(); oc.style.left = p[0] + '%'; oc.style.top = p[1] + '%'; oc.setAttribute('data-spot', p.join(',')); }
        function lit() { var p = spot(); return Math.hypot((p[0] - lx) / 100 * W(), (p[1] - ly) / 100 * H()) <= r() + W() * 0.04; }
        function moveTo(e) {
          var R = box.getBoundingClientRect();
          var nx = Math.max(0, Math.min(100, (e.clientX - R.left) / R.width * 100)), ny = Math.max(4, Math.min(96, (e.clientY - 30 - R.top) / R.height * 100));
          if (px != null && Math.abs(e.clientX - px) > 2) dir = e.clientX > px ? 1 : -1;
          px = e.clientX; lx = nx; ly = ny; place();
        }
        /** 手臂從潛水艇的接頭伸到 (tx, ty)，t＝0～1 */
        function armTo(tx, ty, t) {
          var n = nose(), dx = (tx - n.x) * t, dy = (ty - n.y) * t;
          arm.hidden = false; arm.style.left = n.x + 'px'; arm.style.top = n.y + 'px';
          var cw = Math.round(W() * 0.22);   // 家長 12-13：夾子要比章魚大（章魚 15%、夾子 22% 畫面寬）
          claw.style.width = claw.style.height = cw + 'px'; arm.style.height = cw + 'px';
          arm.style.width = Math.max(cw, Math.hypot(dx, dy) + cw * 0.55) + 'px'; arm.style.transform = 'translateY(-50%) rotate(' + Math.atan2(dy, dx) + 'rad)';
          return { x: n.x + dx, y: n.y + dy };
        }
        async function swing(tx, ty, from, to, ms, each) {
          var n = A.reduceMotion ? 1 : Math.max(1, Math.round(ms / 30));
          for (var i = 1; i <= n; i++) { var k = from + (to - from) * i / n; var tip = armTo(tx, ty, k); if (each) each(tip); await sleep(A.reduceMotion ? 10 : 30); }
        }
        function say(t) { V.say(t); }
        async function grab() {
          if (busy) return;
          if (!lit()) { say('先把探照燈照到章魚的觸手，再按「夾！」'); return; }
          busy = true; box.setAttribute('data-busy', '1'); boost = 1; place();
          var p = spot(), tx = p[0] / 100 * W(), ty = p[1] / 100 * H() - W() * 0.05;
          claw.src = TP2.open; oc.src = TP2.found; oc.classList.add('seen');
          await swing(tx, ty, 0, 1, 450);
          claw.src = TP2.shut;
          if (phase === 0) {
            // 第一次：噴墨躲開
            ink.style.left = p[0] + '%'; ink.style.top = p[1] + '%'; ink.hidden = false; ink.classList.remove('puff'); void ink.offsetWidth; ink.classList.add('puff');
            oc.classList.add('gone');
            await sleep(A.reduceMotion ? 50 : 500);
            claw.src = TP2.open;
            await swing(tx, ty, 1, 0, 350);
            arm.hidden = true;
            await talkSeq([line(WHO.igni('calm', true), '哇，牠噴墨了！別急，再找一次！')]);
            phase = 1; hideAt(); oc.src = TP2.peek; oc.classList.remove('gone', 'seen');
            say('👆 章魚躲到別的地方了，再找找看！');
            setTimeout(function () { ink.hidden = true; }, A.reduceMotion ? 10 : 1200);
          } else {
            // 第二次：夾到了，手臂收回來
            oc.classList.add('gone'); hold.hidden = false;
            await swing(tx, ty, 1, 0, 600, function (tip) { hold.style.left = tip.x + 'px'; hold.style.top = tip.y + 'px'; });
            arm.hidden = true; hold.classList.add('in');
            await sleep(A.reduceMotion ? 50 : 450);
            hold.hidden = true; hold.classList.remove('in');
            cur++; phase = 0;
            V.pad.querySelector('[data-testid=tp2-count]').textContent = '🐙 ' + cur + ' / 2';
            if (cur >= 2) { V.pad.innerHTML = ''; V.say(''); V.play.innerHTML = ''; resolve(); return; }
            if (onFirst) onFirst();
            say('🐙 抓到 1 隻了！還要再找 1 隻！');
            hideAt(); oc.src = TP2.peek; oc.classList.remove('gone', 'seen');
          }
          busy = false; box.setAttribute('data-busy', '0'); place();
        }
        hideAt(); place();
        box.addEventListener('pointerdown', function (e) {
          if (busy) return;
          if (e.target === oc && lit()) { grab(); return; }
          dragging = true; px = null; try { box.setPointerCapture(e.pointerId); } catch (err) { /* 不支援也能點 */ }
          moveTo(e);
        });
        box.addEventListener('pointermove', function (e) { if (dragging && !busy) moveTo(e); });
        box.addEventListener('pointerup', function () { dragging = false; });
        box.addEventListener('pointercancel', function () { dragging = false; });
        V.pad.querySelector('.tp2-grab').onclick = grab;
        var hintLv = 0;
        V.pad.querySelector('[data-testid=tp2-hint]').onclick = function () {
          if (busy) return;
          var p = spot(), dx = p[0] - lx, dy = p[1] - ly;
          var dirTxt = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '右邊' : '左邊') : (dy > 0 ? '下面' : '上面');
          hintLv = hintLv % 2 + 1;
          if (hintLv === 1) say('💡 伊格尼：好像在' + dirTxt + '……');
          else { boost = 1.5; place(); say('💡 伊格尼：探照燈開到最亮！往' + dirTxt + '找找看！'); setTimeout(function () { boost = 1; if (!busy) place(); }, 5000); }
        };
      });
    }
    /**
     * 2026-12-20 小小職人「小小海底尋寶家」（docs/earth/LITTLE_PRO_PLAN.md 第 9 節）：伊格尼的潛水艇在深海用探照燈抓 2 隻章魚，
     * 躲的位置每次隨機（octoHunt 本來就每局隨機挑 2 組）。右上角 ✕ 中途離開。回傳 true＝做完、false＝中途離開。
     */
    async function octoJob(child) {
      if (document.getElementById('fire-s5')) return false;
      var V = sceneStage(TP2.sea, '小小海底尋寶家');
      V.el.classList.add('trip-part', 'pro-octo');
      var quit, q = new Promise(function (r) { quit = r; });
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'rg-x'; x.setAttribute('data-testid', 'pro-octo-quit'); x.setAttribute('aria-label', '離開'); x.textContent = '✕';
      x.onclick = function () { quit(false); };
      V.el.querySelector('.fv-box').appendChild(x);
      try {
        await Promise.race([talkSeq([line(WHO.igni('calm', true), child.name + '，探照燈打開了！今天有 2 隻章魚躲在深海裡，仔細找找看。')]), q]);
        var ok = await Promise.race([octoHunt(V, child, 0).then(function () { return true; }), q]);
        if (ok) { x.remove(); await talkSeq([line(WHO.igni('calm', true), '兩隻章魚都找到了！' + child.name + '，你是厲害的海底尋寶家！')]); }
        return !!ok;
      } finally { V.close(); }
    }
    /** 四島之旅第 1 天會用到的火島圖（土島第 97 格附近先下載；不放 SHELL） */
    function tripAssets() { return [B5.gateIdle, B5.gateGlow, B5.otisSmile, B5.otisTalk, B6.shard, IGNI.calm, SLAB.bg, CORE.cart, CORE.body, CORE.clawOpen, CORE.clawShut, TP2.lava, SLAB.art.slab_flat, SLAB.art.slab_cracked, I + 'volcanic_rock.webp', I + 'round_stone.webp']; }
    /** 四島之旅第 2 天的圖（潛水艇、章魚、深海；不放 SHELL） */
    /** 尋寶書木島頁的圖（樹洞口、松鼠、榛果、寶箱、金色隧道；爬樹洞的圖在 js/climb.js；不放 SHELL） */
    function trip3Assets() { return [TP3.hole, TP3.stick, TP3.nest, TP3.sq, TP3.sqNuts, TP3.chest, TP3.open, TP3.tree].concat(TP3.tunnel, window.CGPClimb ? window.CGPClimb.assets() : []); }
    /** 尋寶書金島頁的圖（礦洞口、小齒爸爸、阿翔、專機、幫小齒起床；不放 SHELL） */
    function trip4Assets() { return [TP4.mine, TP4.dad, TP4.pilot, TP4.house, TP4.field, TP4.land, TP4.fly, TP4.tea, TP4.pearls, TP4.xl, TP4.xlHope, TP4.lemo].concat(window.CGPWake ? window.CGPWake.assets() : []); }
    function trip2Assets() { return [B6.shard, IGNI.calm, TP2.sub, TP2.dive, TP2.window, TP2.open, TP2.shut, TP2.peek, TP2.found, TP2.caught, TP2.ink, TP2.sea, TP2.harbor, TP2.exit]; }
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

    return { crossTrip: crossTrip, crossAssets: crossAssets, FIRE_NPC: FIRE_NPC, FIRE_NOTES: FIRE_NOTES, firePreload: firePreload, fireDecor: fireDecor, fireWelcome: fireWelcome, fireNotes: fireNotes, fireTask: fireTask, findBlock: findBlock, clawGame: clawGame, droneGame: droneGame, tripPart: tripPart, tripAssets: tripAssets, trip2Assets: trip2Assets, octoJob: octoJob, octoAssets: function () { return [IGNI.calm, TP2.sub, TP2.open, TP2.shut, TP2.peek, TP2.found, TP2.caught, TP2.ink, TP2.sea]; }, trip3Assets: trip3Assets, trip4Assets: trip4Assets, trip5Assets: function () { return [TP5.bg, TP5.dish, TP5.xl, TP5.xlTalk, TP5.xlHope, TP5.lemo, TP5.lemoWave, TP4.tea, TP4.pearls]; } };   // clawGame：家長試玩 #claw-test   // findBlock：家長試玩 #find-test
  };
})();
