/* 親子集點 — 幫小齒起床出門上學（2026-12-14；計劃與台詞：docs/earth/EARTH_GOLD_PAGE_PLAN.md 第三節）
 * 早上清單 8 件事（起床、上廁所、洗臉、刷牙、整理書包、吃早餐、穿襪子、穿鞋）＋最後「我今天不想去上學」。
 *   起床固定出狀況（🔴）；其他 7 件每局隨機挑 2 件順利（🟢），剩下 5 件出狀況（起床、穿襪子是 🔴，其他 🟡）。
 *   出狀況時選方法：🗣️ 提醒、🤝 陪他、🎲 用玩的、⏰ 計時器，4 種都算對；小齒每次有 40% 會抗拒（第 3 次一定成功），抗拒一次時鐘 +4 分。
 *   12 秒沒選：播一次後果、時鐘 +3 分（每次要選都算）。紅燈先問原因、接住感受（不會被拒絕）。
 *   時鐘：6:30 開始；7:25 以前出門＝準時、7:26～7:34 輕微遲到、一到 7:35 立刻中斷（嚴重遲到，約 7:37 出門）。
 * 獨立模組，不碰存檔：尋寶書金島頁第 10 格（js/fire.js tripPart 'goldTarget'）、家長試玩 #wake-test 都呼叫 CGPWake.play()；
 * 以後做成獨立小遊戲也直接呼叫（計劃五之二）。存檔點由呼叫的人用 o.onSave 存。
 * 圖（不放 SHELL）：images/earth/trip/wake_*.webp（場景 4:3）、wk_*.webp（道具，已去白底）；小齒媽媽、早餐打翻沿用 images/gold/gear-house/。
 * 自動測試：window.__cgpWakeFast（台詞自動往下、動畫縮短）、__cgpWakeWait（幾秒沒選算拖延）、__cgpWakePlan（{ green: [...], refuse: [true/false...] } 指定隨機結果）。
 */
(function () {
  'use strict';
  var IMG = 'images/earth/trip/', GH = 'images/gold/gear-house/';
  function S(n) { return IMG + n + '.webp'; }
  /** 道具圖；紅茶包 12-14 把繩圈裡的白底清掉，換新檔名 */
  function P(n) { return IMG + 'wk_' + (n === 'gold_teabag' ? 'gold_teabag2' : n) + '.webp'; }
  var ART = { house: GH + 'house.webp', spill: GH + 'spill.webp', mom: GH + 'mom.webp', dad: 'images/gold/technician2.webp', lemo: 'images/earth/npc/lemo_list.webp' };
  /** 時間都用「6:30 以後第幾分鐘」 */
  var CFG = {
    leave: 55,        // 7:25 以前出門＝準時
    severe: 65,       // 7:35 一到就中斷
    severeOut: 67,    // 嚴重遲到約 7:37 出門
    refuse: 0.4,      // 小齒抗拒的機率（每次選方法各自擲；第 3 次一定成功）
    refuseMin: 4,     // 抗拒一次 +4 分
    lateMin: 3,       // 12 秒沒選 +3 分
    wait: 12,         // 幾秒沒選算拖延
    nogoMin: 3,       // 最後「不想上學」3 分
    remind: [45, 50], // 7:15、7:20 媽媽從廚房提醒
    greens: 2         // 起床以外隨機挑幾件順利
  };
  var METHODS = [{ id: 'remind', ico: '🗣️', label: '提醒他' }, { id: 'with', ico: '🤝', label: '陪他一起' }, { id: 'play', ico: '🎲', label: '用玩的方式' }, { id: 'timer', ico: '⏰', label: '用計時器' }];
  var MSTAT = { remind: '🗣️ 提醒', with: '🤝 陪他', play: '🎲 玩的方式', timer: '⏰ 計時器' };
  var THEN = '好，原來你……那我們換一個方法試試看！';
  /**
   * 8 件事。bg＝開始的背景、cue＝出狀況的圖、done＝做好的圖；help＝孩子的小動作（tap 點場景上發光的地方／prop 把道具拿給小齒）。
   * m＝4 種方法［我說、小齒說］；no＝抗拒［小齒說、我接住］；late＝12 秒沒選的旁白；ok＝順利版［小齒說、我說］。
   */
  var TASKS = [
    { id: 'wake', name: '起床', ico: '🛏️', min: 5, red: true, bg: 'wake_bed', cue: 'wake_bed', done: 'wake_stretch',
      help: { type: 'tap', at: [50, 22], ico: '🪟', label: '拉開窗簾', say: '👆 點窗簾，讓陽光照進來！' },
      cueLines: [['kid', '（縮在棉被裡）好睏……我不要起床！']],
      ask: [['me', '小齒，你怎麼了？'], ['kid', '昨天太晚睡了，好睏……頭好重。']],
      accept: '原來你昨天太晚睡，難怪這麼睏。我們先讓陽光叫醒眼睛！',
      m: { remind: ['（指清單）早上清單第一件是「起床」，你可以自己坐起來嗎？', '好……我自己坐起來了！'], with: ['我陪你一起伸懶腰，一、二、三——伸～！', '伸～～！我自己起來了！'],
        play: ['變身火箭起床！倒數 3、2、1，發射！', '咻——火箭小齒起飛！我自己起來了！'], timer: ['我把計時器轉到 5 分鐘囉！計時器響之前，你可以自己坐起來嗎？', '計時器還沒響！我自己起來了！'] },
      no: { remind: ['我知道要起床啦……可是我還好睏！（把頭埋進枕頭）', '好，原來你還好睏。那我們換一個方法試試看！'], with: ['我不要伸懶腰，我要再躺一下下……', '好，你想再躺一下。那我們換一個方法！'],
        play: ['我不要當火箭，火箭好累……', '好，你今天不想玩火箭。我們換一個方法！'], timer: ['計時器好吵，我不要聽！（把計時器推開）', '好，你不喜歡計時器的聲音。那我們換一個方法！'] },
      late: '（小齒又縮回棉被裡，呼嚕呼嚕……）',
      fin: ['kid', '好啦……我起來了！早安，{name}！'] },
    { id: 'toilet', name: '上廁所', ico: '🚽', min: 5, bg: 'wake_bath', cue: 'wake_toilet', done: 'wake_handwash',
      help: { type: 'tap', at: [14, 40], ico: '💡', label: '打開浴室的燈', say: '👆 浴室好暗，幫小齒打開燈！', dim: true },
      cueLines: [['narr', '（小齒坐在馬桶上，頭一點一點的……睡著了！）']],
      m: { remind: ['（敲敲門）小齒，上完廁所要沖水、洗手喔！', '啊！我差點在馬桶上睡著！我自己沖好水、洗好手了！'], with: ['我在門口陪你，我們一起數到 10！', '……9、10！我自己上好了，也洗好手了！'],
        play: ['來比賽！看誰先把手洗得香香的！', '我贏了！我自己洗得香香的！'], timer: ['計時器轉好囉！響之前，上好廁所、洗好手！', '計時器還沒響，我自己弄好了！'] },
      no: { remind: ['我知道啦……（頭還是一點一點的）', '好，光說好像叫不醒你。我們換一個方法！'], with: ['你不要在門口啦，我會害羞！', '好，你會害羞，我不在門口等。我們換一個方法！'],
        play: ['我不想比賽，我還沒醒……', '好，你還沒醒，不想比賽。我們換一個方法！'], timer: ['（小齒拿著計時器轉來轉去）嘀嘀嘀……好好玩！', '好，計時器很好玩，可是現在要上廁所。計時器先放旁邊，我們換一個方法！'] },
      late: '（小齒在馬桶上打起呼來……）',
      ok: ['（自己上好廁所、沖水、洗手）我自己上好了，也洗好手了！', '你記得沖水又洗手，好棒！'] },
    { id: 'face', name: '洗臉', ico: '🧼', min: 3, bg: 'wake_bath', cue: 'wake_daze', done: 'wake_face',
      help: { type: 'prop', prop: 'towel', label: '把毛巾遞給小齒', say: '👆 把毛巾遞給小齒！' },
      cueLines: [['narr', '（小齒拿著毛巾，看著窗外的齒輪小鳥發呆……水龍頭的水一直流）']],
      m: { remind: ['（指清單）現在是洗臉時間，水龍頭要記得關喔！', '對喔！我自己洗好臉、關好水了！'], with: ['我陪你，我們一起潑三下水：一、二、三！', '哇，好冰！我自己洗好了！'],
        play: ['來玩「亮亮臉」！看誰先把臉洗得亮亮的！', '亮亮臉！我自己洗好了！'], timer: ['計時器轉好囉！響之前洗好臉！', '計時器還沒響，我自己洗好了！'] },
      no: { remind: ['我知道啦……（還在看小鳥）', '好，小鳥真的很好看。我們換一個方法！'], with: ['我不要一起潑水，水好冰！', '好，你覺得水好冰。我們換一個方法！'],
        play: ['我不想比，我想看小鳥！', '好，你想看小鳥。我們換一個方法！'], timer: ['（拿起計時器對著窗外轉）滴答滴答，小鳥你聽！', '好，你想給小鳥聽計時器。先放旁邊，我們換一個方法！'] },
      late: '（水嘩啦嘩啦一直流，洗手台的水滿出來了……）',
      ok: ['（自己用冷水洗臉、擦臉）哇，好冰！我醒了！我自己洗好臉了！', '你自己洗得好乾淨！'] },
    { id: 'brush', name: '刷牙', ico: '🪥', min: 5, bg: 'wake_bath', cue: 'wake_brushdaze', done: 'wake_brush',
      help: { type: 'prop', prop: 'toothpaste', label: '把牙膏遞給小齒', say: '👆 把牙膏遞給小齒！' },
      cueLines: [['narr', '（小齒自己擠好牙膏，可是牙刷含在嘴裡，看著鏡子發呆……）']],
      m: { remind: ['（指清單）刷牙要上面、下面、裡面都刷到喔！', '上面、下面、裡面……我自己刷好了！'], with: ['我陪你數，每一邊刷 10 下：1、2、3……', '……10！我自己刷得亮晶晶！'],
        play: ['來比賽！看誰的牙刷先刷出好多泡泡！', '好多泡泡！我自己刷好了！'], timer: ['刷牙計時器轉到 2 分鐘囉，響之前刷好！', '計時器響之前刷好了！我自己刷的！'] },
      no: { remind: ['我知道要刷哪裡啦……（還是在發呆）', '好，你都知道。那我們換一個方法試試看！'], with: ['不要一直數啦，好吵……', '好，數數字太吵了。我們換一個方法！'],
        play: ['我不想比，我想慢慢刷……', '好，你不想比賽。我們換一個方法！'], timer: ['（牙刷還含在嘴裡，一直按計時器）嗶！嗶！嗶！', '好，你很喜歡按計時器。先把它放旁邊，我們換一個方法！'] },
      late: '（牙膏泡泡流到下巴了……小齒還在發呆）',
      ok: ['（自己擠牙膏，上面、下面、裡面都刷到）我自己刷得亮晶晶！', '上面、下面、裡面都刷到了，好厲害！'] },
    { id: 'pack', name: '整理書包', ico: '🎒', min: 7, bg: 'wake_room', cue: 'wake_gear', done: 'wake_pack', board: true,
      cueLines: [['narr', '（小齒拿起書包裡的玩具齒輪，玩了起來……）']],
      m: { remind: ['（指清單）現在是整理書包的時間，齒輪放學再玩！', '對喔，放學再玩！'], with: ['我陪你一起整理：你放東西，我幫你看清單。', '好，我們一起！'],
        play: ['來玩「書包尋寶」！我唸一樣，你找一樣！', '好好玩！我來找！'], timer: ['我把計時器轉到 7 分鐘，響之前整理好，就來得及吃早餐喔！', '我要快一點！'] },
      no: { remind: ['再玩一下下就好嘛！', '好，齒輪真的很好玩。我們換一個方法！'], with: ['我不要整理，我要玩齒輪！', '好，你現在很想玩。我們換一個方法！'],
        play: ['我不想玩尋寶，我只想玩齒輪！', '好，你不想玩尋寶。我們換一個方法！'], timer: ['（把計時器放在玩具齒輪上，一起轉起來）轉轉轉！', '好，計時器和齒輪都好好玩。先收起來，我們換一個方法！'] },
      late: '（齒輪滾到床底下，小齒趴下去找了好久……）',
      ok: ['要整理書包了！今天要帶什麼呢？', '萊莫教過我，東西多的時候用這三招！'] },
    { id: 'eat', name: '吃早餐', ico: '🍞', min: 10, bg: 'wake_table', cue: 'wake_toastslow', done: 'wake_toast',
      intro: [['mom', '（從廚房探頭）早餐好了！今天是吐司和牛奶喔！']],
      help: { type: 'tap', at: [52, 62], ico: '🍞', label: '點餐桌叫小齒來吃', say: '👆 點一下餐桌，叫小齒來吃早餐！' },
      cueLines: [['narr', '（一口吐司嚼好久好久……眼睛又快閉起來了）']],
      m: { remind: ['吃完早餐就要穿襪子、穿鞋出門囉，要專心吃！', '我要專心吃，吃完就出門！'], with: ['我陪你坐在這裡，你咬一口，我數一下！', '一口、兩口、三口……我自己吃完了！'],
        play: ['吐司變成小火車，嘟嘟——開進山洞囉！', '嘟嘟！火車都開進去了，我自己吃完了！'], timer: ['時鐘的長針走到 1 之前吃完喔！', '我要專心吃！……吃完了，長針還沒到 1！'] },
      no: { remind: ['我有在吃啊……（繼續慢慢嚼）', '好，你有在吃。那我們換一個方法試試看！'], with: ['你一直看我吃，我會吃不下……', '好，被看著會吃不下。我們換一個方法！'],
        play: ['吐司才不是火車啦！', '好，吐司不是火車。我們換一個方法！'], timer: ['我看不懂時鐘啦！', '好，原來你還看不懂時鐘。我們換一個方法！'] },
      late: '（小齒打了個哈欠，牛奶打翻了……）', lateImg: ART.spill,
      ok: ['（一口一口專心吃）我自己吃完了！好飽！', '你吃得好專心！'] },
    { id: 'socks', name: '穿襪子', ico: '🧦', min: 3, red: true, bg: 'wake_room', cue: 'wake_sockcry', done: 'wake_sockon',
      help: { type: 'prop', prop: 'socks', label: '把襪子拿到小齒旁邊', say: '👆 把襪子拿到小齒旁邊！' },
      fix: { type: 'prop', prop: 'socks', label: '把襪子翻過來、拉平', say: '👆 點襪子，把它翻過來、拉平！' },
      cueLines: [['kid', '（哭著把襪子丟掉）襪子怪怪的！我不要穿！']],
      ask: [['me', '小齒，襪子怎麼了？'], ['kid', '襪子裡面刺刺的，好不舒服！']],
      accept: '原來是刺刺的，難怪不想穿。我們先把它翻過來看看……', fixed: '拉平了！',
      m: { remind: ['（指清單）襪子拉平了，現在是穿襪子。你可以自己穿嗎？', '可以！這樣就不刺了！'], with: ['我陪你：你先穿左腳，我幫你拿著右腳的襪子。', '左腳好了，右腳也好了！我自己穿好了！'],
        play: ['襪子變成小隧道，腳丫火車要開過去囉！', '嘟嘟！穿過隧道了！這樣就不刺了！'], timer: ['計時器轉好囉！響之前，你可以自己穿好嗎？', '可以！……穿好了，這樣就不刺了！'] },
      no: { remind: ['我知道要穿……可是我還在生氣！', '好，你還在生氣，沒關係。我們換一個方法！'], with: ['不要一直看我穿啦……', '好，你不想被看著穿。我們換一個方法！'],
        play: ['襪子才不是隧道！', '好，你不想玩隧道。我們換一個方法！'], timer: ['計時器一直滴答滴答，我更想哭了……', '好，計時器的聲音讓你更難過。我們換一個方法！'] },
      late: '（小齒把另一隻襪子也丟得遠遠的……）',
      ok: ['（自己把襪子拉平、穿好）我自己穿好襪子了！', '你自己穿得好整齊！'] },
    { id: 'shoes', name: '穿鞋', ico: '👟', min: 2, bg: 'wake_door', cue: 'wake_shoewrong', done: 'wake_shoes',
      intro: [['dad', '（打開大門走進來）我回來了！小齒，爸爸在門口等你喔！']],
      help: { type: 'prop', prop: 'shoes', label: '把鞋子拿到門口', say: '👆 把鞋子拿到門口給小齒！' },
      cueLines: [['narr', '（小齒把鞋子穿反了，還在玩魔鬼氈，嘶啦、嘶啦……）']],
      m: { remind: ['（指清單）最後一件是穿鞋，爸爸在等你喔！鞋子左右要看清楚。', '咦，穿反了！我自己換過來，穿好了！'], with: ['我陪你看：兩隻鞋子的頭要朝外，像兩個好朋友！', '好朋友！我自己穿好了！'],
        play: ['來比賽！看你穿鞋快，還是爸爸開門快！', '我贏了！我自己穿好了！'], timer: ['計時器轉好囉！響之前穿好鞋！', '計時器還沒響，我自己穿好了！'] },
      no: { remind: ['我知道啦，可是魔鬼氈好好玩！（嘶啦、嘶啦）', '好，魔鬼氈很好玩。我們換一個方法！'], with: ['我自己會看啦，你不要看！（鞋子還是穿反的）', '好，你想自己來。我們換一個方法！'],
        play: ['我不想比賽……我不想出門……', '好，你今天不想比賽。我們換一個方法！'], timer: ['（拿著計時器，把魔鬼氈撕開又黏上）嘶啦！滴答！', '好，你在跟計時器玩。先放旁邊，我們換一個方法！'] },
      late: '（小齒坐在玄關，一直玩魔鬼氈，嘶啦、嘶啦……）',
      ok: ['（自己坐好穿鞋，魔鬼氈「啪」一聲）我自己穿好了！', '你自己穿得好快！'] }
  ];
  /** 整理書包：萊莫的小板板（5 樣要帶的、2 樣不用帶的） */
  var PACK = [{ id: 'textbook', name: '課本' }, { id: 'contact_book', name: '聯絡簿' }, { id: 'pencil_case', name: '鉛筆盒' }, { id: 'water_bottle', name: '水壺' }, { id: 'lunch_bag', name: '餐袋' }];
  var NOPACK = [{ id: 'toy_gear', name: '玩具齒輪' }, { id: 'pillow', name: '枕頭' }, { id: 'toothpaste', name: '牙膏' }, { id: 'toast', name: '吐司' }];   // 12-15 家長：圖卡 3×3，多 2 個干擾物（用現有的圖）
  var IDEAS = ['出門前先講一次給爸爸聽，練習看看', '把要講的重點畫在小板板上帶去', '講錯了也沒關係，老師和同學會幫你'];

  function fmt(t) { var m = 30 + t, hh = 6 + Math.floor(m / 60), mm = m % 60; return hh + ':' + (mm < 10 ? '0' : '') + mm; }
  function speak(t) { var m = 30 + t, hh = 6 + Math.floor(m / 60), mm = m % 60; return hh + ' 點 ' + mm + ' 分'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  /** 嚴重遲到：時鐘一到 7:35 就丟這個，中斷到 3-7 */
  function Severe() { this.severe = true; }

  /** 會用到的圖（第 97 格附近先下載；不放 SHELL） */
  function assets() {
    var out = [S('gold_mine_exit'), S('wake_room'), S('wake_door'), S('wake_rush'), S('wake_road'), S('wake_nogo'), S('wake_lie'), S('wake_hug'), S('wake_bye'), ART.spill, ART.mom, ART.dad, ART.lemo];
    TASKS.forEach(function (T) { [T.bg, T.cue, T.done].forEach(function (n) { if (out.indexOf(S(n)) < 0) out.push(S(n)); }); });
    ['gold_teabag', 'gold_pearls', 'gear_timer', 'towel', 'toothpaste', 'socks', 'shoes', 'schoolbag_open', 'schoolbag_shut', 'toast'].concat(PACK.concat(NOPACK).map(function (x) { return x.id; })).forEach(function (n) { out.push(P(n)); });
    return out;
  }

  /** 時鐘（SVG）：長短針、剩下時間的扇形（到 5＝7:25）、5 放大加 ❗️ */
  function clockSvg() {
    var nums = '';
    for (var i = 1; i <= 12; i++) {
      var a = i * Math.PI / 6, x = 50 + 37 * Math.sin(a), y = 50 - 37 * Math.cos(a) + 3.6;
      nums += i === 5 ? '<text x="' + x.toFixed(1) + '" y="' + (y + 1).toFixed(1) + '" class="wk-n5">5</text><text x="' + (x + 9).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" class="wk-bang">❗</text>'
        : '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' + i + '</text>';
    }
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" class="wk-face"></circle><path class="wk-sector" d=""></path>' + nums +
      '<line class="wk-hh" x1="50" y1="50" x2="50" y2="28"></line><line class="wk-mh" x1="50" y1="50" x2="50" y2="16"></line><circle cx="50" cy="50" r="3" class="wk-pin"></circle></svg>';
  }

  /**
   * 開始玩。o：{ name, kidImg, sound, reduceMotion, from（0 從頭、1 從第 1 件、2 從第 5 件、3 從不想上學）, state（存檔點的狀態）,
   *   onSave(step, state)（存檔點：1 看完開場、2 刷完牙、3 穿好鞋）, title }
   * @returns Promise<{ t 出門時間（6:30 以後幾分）, end: 'ok'|'light'|'severe', used, refused, dawdle, perfect, done（做完幾件） }>
   */
  function play(o) {
    o = o || {};
    var fast = !!window.__cgpWakeFast, still = !!o.reduceMotion;
    var waitSec = window.__cgpWakeWait || CFG.wait;
    var plan = window.__cgpWakePlan || {};
    var name = o.name || '小朋友';
    var st0 = o.state || {};
    var S0 = { t: st0.t || 0, refused: st0.refused || 0, dawdle: st0.dawdle || 0, used: Object.assign({ remind: 0, with: 0, play: 0, timer: 0 }, st0.used || {}), said: st0.said || 0 };
    var from = Math.max(0, Math.min(3, o.from || 0));
    var done = from >= 3 ? 8 : from >= 2 ? 4 : 0;   // 做完幾件
    var greens = plan.green ? plan.green.slice() : shuffle(TASKS.slice(1).map(function (T) { return T.id; })).slice(0, CFG.greens);
    var refusePlan = plan.refuse ? plan.refuse.slice() : null;

    return new Promise(function (resolve) {
      var el = document.createElement('div');
      el.className = 'wake'; el.id = 'wake'; el.setAttribute('data-testid', 'wake');
      // 12-15 家長：8 件事的清單移到畫面最上面
      el.innerHTML = '<div class="wk-box">' +
        '<ol class="wk-list" data-testid="wk-list">' + TASKS.map(function (T, i) { return '<li data-i="' + i + '"><span>' + T.ico + '</span><small>' + T.name + '</small></li>'; }).join('') + '</ol>' +
        '<div class="wk-scene" data-testid="wk-scene">' +
        '<img class="wk-bg" alt="" draggable="false"><img class="wk-fade" alt="" draggable="false">' +
        '<div class="wk-light" data-testid="wk-light" hidden><span class="wk-lab">小齒</span><i class="r"></i><i class="y"></i><i class="g"></i></div>' +
        '<img class="wk-mom" data-testid="wk-mom" src="' + ART.mom + '" alt="小齒媽媽" draggable="false" hidden>' +
        '<div class="wk-play"></div></div>' +
        // 12-14 家長：時鐘會擋到圖（浴室小鳥、門上、齒輪裝飾），移到圖下面：左邊時鐘、右邊出門資訊／整理書包時的清單
        '<div class="wk-stat" data-testid="wk-stat"><div class="wk-clock" data-testid="wk-clock">' + clockSvg() + '<b class="wk-dig" data-testid="wk-time">6:30</b><span class="wk-plus" hidden></span></div>' +
        '<div class="wk-info" data-testid="wk-info"><p class="wk-goal">🚪 <b>7:25</b> 以前出門</p><p class="wk-left" data-testid="wk-left"></p><p class="wk-nowt" data-testid="wk-nowt"></p></div>' +
        '<div class="wk-need" data-testid="wk-need" hidden><b>📋 上學物品清單</b><ul class="wk-ticks">' + PACK.map(function (x) { return '<li data-id="' + x.id + '"><img src="' + P(x.id) + '" alt="" draggable="false"><small>' + x.name + '</small><b class="wk-chk" data-testid="wk-chk-' + x.id + '">☐</b></li>'; }).join('') + '</ul></div></div>' +
        '<div class="wk-talk" data-testid="wk-talk" hidden><img class="wk-face-img" alt="" hidden draggable="false"><div class="wk-tx"><b class="wk-who"></b><p class="wk-line" data-testid="wk-line"></p></div><button type="button" class="wk-next" data-testid="wk-next" aria-label="下一句">▶</button></div>' +
        '<div class="wk-pad" data-testid="wk-pad"></div></div>';
      document.body.appendChild(el);
      var Q = function (s) { return el.querySelector(s); };
      var scene = Q('.wk-scene'), bgImg = Q('.wk-bg'), fade = Q('.wk-fade'), layer = Q('.wk-play'), pad = Q('.wk-pad'), talkBox = Q('.wk-talk');
      var tShown = S0.t;

      function sleep(ms) { return new Promise(function (r) { setTimeout(r, fast ? Math.min(ms, 20) : still ? Math.min(ms, 200) : ms); }); }
      function bg(n, ms) {
        var src = n.indexOf('/') >= 0 ? n : S(n);
        el.setAttribute('data-bg', src.replace(/^.*\/|\.webp$/g, ''));
        if (bgImg.getAttribute('src') === src) return Promise.resolve();   // 已經是這張就不再淡入
        talkBox.hidden = true;   // 換場景時先收起上一句，下一句再出來
        if (fast || still || !ms || !bgImg.getAttribute('src')) { bgImg.src = src; return Promise.resolve(); }
        return new Promise(function (res) {
          fade.style.transition = 'none'; fade.style.opacity = '0'; fade.src = src; void fade.offsetWidth;
          fade.style.transition = 'opacity ' + ms + 'ms'; fade.style.opacity = '1';
          setTimeout(function () { bgImg.src = src; fade.style.transition = 'none'; fade.style.opacity = '0'; res(); }, ms + 30);
        });
      }
      function light(c) {
        var L = Q('.wk-light');
        L.hidden = !c; L.setAttribute('data-c', c || '');
      }
      function mark(i, how) { var li = el.querySelector('.wk-list li[data-i="' + i + '"]'); if (li) { li.className = how; li.setAttribute('data-done', how); } }
      function now(i) {
        el.querySelectorAll('.wk-list li').forEach(function (li) { li.classList.toggle('now', Number(li.getAttribute('data-i')) === i); });
        var T = TASKS[i]; Q('.wk-nowt').textContent = T ? '現在：' + T.ico + ' ' + T.name : i === -2 ? '' : '最後一關：出門！';
      }
      /** 小齒媽媽站在玄關（開場、結尾） */
      function mom(on) { Q('.wk-mom').hidden = !on; }
      /** 狀態列右邊：出門資訊 ↔ 整理書包的「今天要帶」清單 */
      function need(on) { Q('.wk-info').hidden = !!on; Q('.wk-need').hidden = !on; }

      /* ---------- 時鐘 ---------- */
      function drawClock(t) {
        var m = (30 + t) % 60, hr = (6 + Math.floor((30 + t) / 60)) % 12 + m / 60;
        var mh = Q('.wk-mh'), hh = Q('.wk-hh'), sec = Q('.wk-sector'), clock = Q('.wk-clock');
        mh.setAttribute('transform', 'rotate(' + (m * 6) + ' 50 50)');
        hh.setAttribute('transform', 'rotate(' + (hr * 30) + ' 50 50)');
        var left = CFG.leave - t;
        if (left > 0) {
          var a0 = m * 6, a1 = a0 + left * 6, R = 44, big = left * 6 > 180 ? 1 : 0;
          var p0 = [50 + R * Math.sin(a0 * Math.PI / 180), 50 - R * Math.cos(a0 * Math.PI / 180)], p1 = [50 + R * Math.sin(a1 * Math.PI / 180), 50 - R * Math.cos(a1 * Math.PI / 180)];
          sec.setAttribute('d', 'M50 50 L' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + ' A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' Z');
          clock.setAttribute('data-c', left >= 15 ? 'g' : left >= 5 ? 'y' : 'r');
        } else { sec.setAttribute('d', ''); clock.setAttribute('data-c', 'late'); }
        Q('.wk-dig').textContent = fmt(t);
        var lt = Math.round(left);
        Q('.wk-left').textContent = lt > 0 ? '還有 ' + lt + ' 分鐘' : lt === 0 ? '現在就要出門！' : '已經晚了 ' + (-lt) + ' 分鐘';
        Q('.wk-left').classList.toggle('late', lt < 5);
        el.setAttribute('data-t', t);
      }
      /** 時鐘往前走 n 分：kind＝'walk'（做完一件事，慢慢走）、'jump'（拖延／抗拒，快轉並跳出「+n 分」） */
      async function advance(n, kind) {
        if (!n) return;
        var from0 = S0.t, to = S0.t + n;
        S0.t = to;
        if (kind === 'jump') { var plus = Q('.wk-plus'); plus.textContent = '⏰ +' + n + ' 分'; plus.hidden = false; plus.classList.remove('pop'); void plus.offsetWidth; plus.classList.add('pop'); setTimeout(function () { plus.hidden = true; }, fast ? 30 : 1600); }
        var steps = fast || still ? 1 : n * (kind === 'jump' ? 2 : 4), dt = kind === 'jump' ? 40 : 90;
        for (var i = 1; i <= steps; i++) { tShown = from0 + n * i / steps; drawClock(tShown); if (i < steps) await sleep(dt); }
        drawClock(to);
        if (to >= CFG.severe) throw new Severe();
        // 媽媽從廚房提醒（7:15、7:20；一次跳過兩個只說後面那一句）
        var lvl = to >= CFG.remind[1] ? 2 : to >= CFG.remind[0] ? 1 : 0;
        if (lvl > S0.said) {
          S0.said = lvl;
          await say(lvl === 2 ? [['mom', '（從廚房喊）再 5 分鐘就要出門囉！']] : [['mom', '（從廚房喊）' + name + '，已經 7 點 15 分囉！再 10 分鐘就要出門了！']]);
          hideTalk();
        }
      }

      /* ---------- 對話 ---------- */
      var WHO = { me: function () { return { who: name, img: o.kidImg }; }, kid: function () { return { who: '小齒', img: '' }; }, mom: function () { return { who: '小齒媽媽', img: ART.mom }; },
        dad: function () { return { who: '小齒爸爸', img: ART.dad }; }, lemo: function () { return { who: '萊莫的話', img: ART.lemo }; }, narr: function () { return { who: '', img: '' }; } };
      function say(lines) {
        return lines.reduce(function (pr, L) { return pr.then(function () { return sayOne(L[0], L[1]); }); }, Promise.resolve());
      }
      function sayOne(who, text) {
        var W = (WHO[who] || WHO.narr)();
        text = String(text).replace(/\{name\}/g, name);
        talkBox.hidden = false; talkBox.setAttribute('data-who', who);
        var im = Q('.wk-face-img');
        if (W.img) { im.src = W.img; im.hidden = false; } else im.hidden = true;
        Q('.wk-who').textContent = W.who; Q('.wk-line').textContent = text;
        talkBox.classList.toggle('narr', who === 'narr');
        return new Promise(function (r) {
          var done0 = false;
          function go() { if (done0) return; done0 = true; talkBox.onclick = null; r(); }
          talkBox.onclick = go;
          if (fast) setTimeout(go, 15);
        });
      }
      function hideTalk() { talkBox.hidden = true; }

      /* ---------- 選擇（12 秒沒選＝拖延） ---------- */
      /**
       * 跳出按鈕讓孩子選。opts：[{ id, label, off }]；onLate＝12 秒沒選時演什麼（會 +3 分），演完再問一次。
       */
      function ask(prompt, opts, onLate, cls) {
        return new Promise(function (resolve0, reject0) {
          var timer = null;
          function show() {
            pad.innerHTML = '<p class="wk-ask">' + esc(prompt) + '</p><div class="wk-opts ' + (cls || '') + '">' + opts.map(function (x) {
              return '<button type="button" class="btn' + (x.off ? '' : ' primary') + ' wk-opt" data-id="' + x.id + '"' + (x.off ? ' disabled' : '') + ' data-testid="wk-opt-' + x.id + '">' + esc(x.label) + '</button>';
            }).join('') + '</div><i class="wk-bar" data-testid="wk-bar"></i>';
            var bar = pad.querySelector('.wk-bar'); void bar.offsetWidth; bar.style.transition = 'transform ' + waitSec + 's linear'; bar.style.transform = 'scaleX(0)';
            pad.onclick = function (e) {
              var b = e.target.closest('.wk-opt'); if (!b || b.disabled) return;
              clearTimeout(timer); pad.onclick = null; pad.innerHTML = '';
              resolve0(b.getAttribute('data-id'));
            };
            timer = setTimeout(function () {
              pad.onclick = null; pad.innerHTML = '';
              S0.dawdle++;
              Promise.resolve(onLate ? onLate() : null).then(function () { return advance(CFG.lateMin, 'jump'); }).then(show, reject0);
            }, waitSec * 1000);
          }
          show();
        });
      }
      /** 點場景上發光的地方（窗簾、燈、餐桌）／把道具拿給小齒：孩子的小動作 */
      function helpAct(H) {
        return new Promise(function (r) {
          hideTalk();
          pad.innerHTML = '<p class="wk-ask">' + esc(H.say) + '</p>';
          if (H.type === 'tap') layer.innerHTML = '<button type="button" class="wk-tap" data-testid="wk-help" style="left:' + H.at[0] + '%;top:' + H.at[1] + '%" aria-label="' + esc(H.label) + '"><span>' + H.ico + '</span></button>';
          else layer.innerHTML = '<button type="button" class="wk-prop" data-testid="wk-help" aria-label="' + esc(H.label) + '"><img src="' + P(H.prop) + '" alt="" draggable="false"></button>';
          layer.querySelector('[data-testid=wk-help]').onclick = async function () {
            this.onclick = null; this.classList.add('go');
            await sleep(450);
            layer.innerHTML = ''; pad.innerHTML = ''; r();
          };
        });
      }
      /** 小齒抗拒嗎（第 1、2 次各 40%，第 3 次一定成功） */
      function refuses(k) {
        if (k >= 2) return false;
        if (refusePlan) return !!refusePlan.shift();
        return Math.random() < CFG.refuse;
      }
      /** 選方法 → 可能被拒絕 → 換方法；回傳成功的方法 */
      async function methods(T, idx) {
        var off = {}, k = 0;
        for (;;) {
          var opts = METHODS.map(function (M) { return { id: M.id, label: M.ico + ' ' + M.label, off: off[M.id] }; });
          var id = await ask('要怎麼幫小齒呢？選一個方法', opts, async function () {
            if (T.lateImg) { await bg(T.lateImg, 300); await say([['narr', T.late]]); await bg(T.cue, 300); }
            else { scene.classList.remove('shake'); void scene.offsetWidth; scene.classList.add('shake'); await say([['narr', T.late]]); }
            hideTalk();
          }, 'four');
          if (refuses(k)) {
            k++; S0.refused++; off[id] = true;
            await say([['me', T.m[id][0]], ['kid', T.no[id][0]], ['me', T.no[id][1] || THEN]]);
            hideTalk();
            await advance(CFG.refuseMin, 'jump');
            continue;
          }
          S0.used[id]++;
          await say([['me', T.m[id][0]]]);
          light('g');
          await bg(T.done, 300);   // 12-14 家長：小齒動起來說話的時候，就換成做好的圖
          await say([['kid', T.m[id][1]]]);
          return id;
        }
      }

      /* ---------- 萊莫的小板板三招（整理書包） ---------- */
      async function packBoard() {
        await say([['me', '萊莫教過我，東西多的時候用這三招！'], ['narr', '（📋 拿出萊莫的小板板）'], ['kid', '今天要帶：課本、聯絡簿、鉛筆盒、水壺、餐袋！']]);
        hideTalk();
        // 第 1、2 招（家長 12-15 合成一輪；版面方案 1）：板子上是書包＋右邊 3×3 圖卡，點了就放進書包；下面的「上學物品清單」框框馬上打勾
        layer.innerHTML = '<div class="wk-board" data-testid="wk-board"><b>📋 第 1、2 招：點圖卡放進書包，放好就打勾</b><div class="wk-pack"><img class="wk-bag" src="' + P('schoolbag_open') + '" alt="打開的書包" draggable="false"><div class="wk-cards"></div></div></div>';
        need(true);
        var got = 0, deck = shuffle(PACK.concat(NOPACK).map(function (x) { return { id: x.id, name: x.name }; })), box = layer.querySelector('.wk-cards');   // 每局複製一份：「放進去了」不能記在共用的 PACK 上，不然再玩一次圖卡一開始就是灰的
        function ask(msg) { pad.innerHTML = '<p class="wk-ask">' + msg + '</p>'; }
        function cards() {
          box.innerHTML = deck.map(function (x) { return '<button type="button" class="wk-card' + (x.in ? ' in' : '') + '" data-testid="wk-card-' + x.id + '" data-id="' + x.id + '"' + (x.in ? ' disabled' : '') + '><img src="' + P(x.id) + '" alt="" draggable="false"><small>' + x.name + '</small></button>'; }).join('');
        }
        await new Promise(function (r) {
          cards(); ask('👆 照下面的清單，把今天要帶的東西放進書包');
          box.onclick = async function onCard(e) {
            var b = e.target.closest('.wk-card'); if (!b || b.disabled) return;
            var id = b.getAttribute('data-id'), it = PACK.filter(function (x) { return x.id === id; })[0];
            if (!it) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); ask('🤔 今天上學要用到它嗎？清單上沒有喔！'); return; }
            deck.filter(function (x) { return x.id === id; })[0].in = true;
            b.disabled = true; b.classList.add('in');
            var li = Q('.wk-need li[data-id="' + id + '"]'); li.classList.add('ok'); li.querySelector('.wk-chk').textContent = '☑';
            got++;
            ask('👍 ' + it.name + '放好了，打勾！還有 ' + (PACK.length - got) + ' 樣');
            if (got === 3) {   // 放到一半，小齒又分心了
              box.onclick = null; box.innerHTML = ''; pad.innerHTML = '';
              // 12-15 家長：跳一個小視窗，截原本「小齒玩齒輪」的圖（wake_gear）
              var pop = document.createElement('div'); pop.className = 'wk-gearpop'; pop.setAttribute('data-testid', 'wk-gearpop');
              pop.innerHTML = '<i role="img" aria-label="小齒又玩起齒輪" style="background-image:url(' + S('wake_gear') + ')"></i><small>⚙️ 又玩起齒輪了……</small>';
              layer.appendChild(pop);
              await say([['narr', '（放到一半，小齒又拿起玩具齒輪……）'], ['me', '清單：還有 2 樣沒勾喔！'], ['kid', '對喔！先放完再說！']]);
              pop.remove();
              hideTalk();
              cards(); ask('👆 還有 2 樣，繼續放進書包！');
              box.onclick = onCard;
            } else if (got >= PACK.length) { box.onclick = null; setTimeout(function () { pad.innerHTML = ''; box.remove(); r(); }, fast ? 20 : 600); }
          };
        });
        // 第 3 招：最後再檢查一次（水壺被拿出來喝，忘了放回去）
        // 12-15 家長：小齒喝水時，水壺放在書包外面（wk_water_bottle 已去白底）
        var bt = document.createElement('img'); bt.className = 'wk-outbottle'; bt.setAttribute('data-testid', 'wk-outbottle'); bt.src = P('water_bottle'); bt.alt = '書包外面的水壺'; bt.draggable = false;
        layer.querySelector('.wk-pack').appendChild(bt);
        await say([['kid', '好渴喔……（拿出水壺喝一口，順手放在桌上）']]);
        hideTalk();
        var wb = Q('.wk-need li[data-id="water_bottle"]'); wb.classList.add('out');
        layer.querySelector('.wk-board b').textContent = '📋 第 3 招：最後再檢查一次';
        pad.innerHTML = '<button type="button" class="btn primary block" data-testid="wk-check">🔍 最後檢查</button>';
        await new Promise(function (r) { pad.querySelector('button').onclick = function () { pad.innerHTML = ''; r(); }; });
        wb.classList.add('miss');
        await say([['me', '清單上水壺打勾了，書包裡卻沒有！'], ['kid', '啊！差點忘了！（自己把水壺放回書包，拉上拉鍊）']]);
        wb.classList.remove('out', 'miss');
        bt.remove();
        layer.querySelector('.wk-bag').src = P('schoolbag_shut');
        await say([['lemo', '打勾了也要再檢查一次，才不會漏掉！']]);
        layer.innerHTML = '';
        need(false);
      }

      /* ---------- 一件事 ---------- */
      async function task(i) {
        var T = TASKS[i], green = greens.indexOf(T.id) >= 0 && !(i === 0);
        now(i);
        el.setAttribute('data-task', T.id); el.setAttribute('data-green', green ? '1' : '0');
        await bg(T.bg, 400);
        light(null);
        if (T.intro) await say(T.intro);
        if (T.red && !green) {
          // 🔴 先讓小齒說出原因、接住感受、把原因處理掉 → 🟡
          if (T.help && T.help.dim) scene.classList.add('dim');
          await bg(T.cue, 300);
          light('r');
          await say(T.cueLines.concat(T.ask, [['me', T.accept]]));
          await helpAct(T.fix || T.help);
          if (T.fixed) await say([['me', T.fixed]]);
          light('y');
          await methods(T, i);
        } else {
          if (T.help) {
            if (T.help.dim) scene.classList.add('dim');
            await helpAct(T.help);
            scene.classList.remove('dim');
          }
          if (!green) {
            await bg(T.cue, 300);
            light('y');
            await say(T.cueLines);
            await methods(T, i);
          } else {
            light('g');
            if (!T.board) { await bg(T.done, 300); await say([['kid', T.ok[0]], ['me', T.ok[1]]]); }
            else await say([['kid', T.ok[0]]]);
          }
        }
        scene.classList.remove('dim');
        if (T.board) await packBoard();
        light('g');
        await bg(T.done, 300);
        if (T.fin) await say([T.fin]);
        else if (T.board) await say([['kid', '小板板上都打勾了，我自己整理好書包了！原來萊莫的小板板這麼好用，我也要做一塊！']]);
        hideTalk();
        mark(i, 'ok'); done = i + 1;
        el.setAttribute('data-done', done);
        await advance(T.min, 'walk');
      }

      /* ---------- 最後：我今天不想去上學 ---------- */
      async function nogo() {
        now(-1);
        el.setAttribute('data-task', 'nogo');
        await bg('wake_nogo', 400);
        light(null);
        await advance(CFG.nogoMin, 'walk');
        await say([['dad', '小齒，出發囉！（打開大門）'], ['kid', '（停在門口）可是……我今天不想去上學！']]);
        hideTalk();
        light('r');
        var step = 0, opts = [{ id: 'ask', label: '🙋 問他怎麼了' }, { id: 'feel', label: '💬 說出他的感受' }, { id: 'idea', label: '💡 一起想辦法' }];
        var want = ['ask', 'feel', 'idea'];
        while (step < 3) {
          var id = await ask('小齒不想出門，怎麼辦？', opts.map(function (x, k) { return { id: x.id, label: x.label, off: k < step }; }), async function () {
            await bg('wake_lie', 300); await say([['narr', '（小齒躺在玄關，不起來……）']]); hideTalk(); await bg('wake_nogo', 300);
          });
          if (id !== want[step]) {
            await say([['kid', '（搖搖頭）可是你都不知道我在擔心什麼……'], ['narr', step === 0 ? '💡 提示：先問問小齒怎麼了' : step === 1 ? '💡 提示：先說出小齒的感受' : '💡 提示：一起想辦法']]);
            hideTalk(); continue;
          }
          if (id === 'ask') await say([['me', '小齒，你怎麼了？'], ['kid', '（小聲）今天要上台介紹我做的齒輪玩具……我怕講錯，大家會笑我。']]);
          if (id === 'feel') { await say([['me', '你是不是有點緊張、有點擔心？'], ['kid', '嗯……（點點頭）']]); light('y'); }
          if (id === 'idea') {
            await say([['me', '我們一起想辦法！你覺得哪一個好？']]);
            hideTalk();
            var pick = await ask('一起想辦法（選一個）', IDEAS.map(function (t, k) { return { id: 'i' + k, label: t }; }), null, 'ideas');
            await say([['me', IDEAS[Number(pick.slice(1))] + '！'], ['kid', '我還是有一點緊張……不過，我想試試看！']]);
            light('g');
          }
          hideTalk(); step++;
        }
      }

      function stats() {
        var parts = METHODS.filter(function (M) { return S0.used[M.id] > 0; }).sort(function (a, b) { return S0.used[b.id] - S0.used[a.id]; }).map(function (M) { return MSTAT[M.id] + ' ' + S0.used[M.id] + ' 次'; });
        return parts.length ? parts.join('、') : '';
      }
      async function ending() {
        light(null);
        var late = S0.t > CFG.leave;
        await bg('wake_hug', 400);
        await say([['dad', '（蹲下來抱抱小齒）有一點緊張沒關係，爸爸陪你走到學校。'],
          late ? ['dad', '已經 ' + speak(S0.t) + ' 了，比平常晚了 ' + (S0.t - CFG.leave) + ' 分鐘！遲到的話，老師可能會念你，也會錯過早上的升旗喔。我們走快一點！'] : ['dad', fmt(S0.t) + '，剛剛好，出發！'],
          late ? ['kid', name + '，謝謝你！我們要走快一點了！'] : ['kid', name + '，謝謝你！我今天沒有遲到！']]);
        await bg('wake_bye', 400);
        await say([['narr', '（小齒揹著書包，跟爸爸揮揮手出門了）']]);
        await bg('wake_door', 400); mom(true);
        var st = stats(), L = [['narr', '（小齒媽媽從廚房走出來，站在玄關）']];
        if (st) L.push(['mom', name + '，你今天用了 ' + st + '，每種方法都能幫上忙！']);
        if (S0.refused) L.push(['mom', '小齒不想要的時候，你沒有生氣，換一個方法再試試，這樣最棒了！']);
        L.push(['mom', '最後你先問小齒怎麼了、說出他的感受，再一起想辦法，小齒才願意出門。謝謝你！'], ['mom', '多虧你幫忙，紅茶包和黃金珍珠都做好了。這是我們家的招牌喔！'], ['me', '謝謝小齒媽媽！小莉一定會很開心！']);
        await say(L);
      }
      async function severeEnd() {
        light(null); pad.innerHTML = ''; layer.innerHTML = ''; scene.classList.remove('dim');
        for (var i = done; i < TASKS.length; i++) mark(i, 'skip');
        now(-1);
        S0.t = Math.max(S0.t, CFG.severe); drawClock(S0.t);
        el.setAttribute('data-task', 'severe');
        await bg('wake_rush', 300);
        var L = [['narr', '（時鐘指到 7 點 35 分，大門砰一聲打開）'], ['dad', '已經 7 點 35 分了！再不出門就來不及了！'], ['kid', '可是我還沒……'], ['dad', '沒關係，路上再說，快！']];
        if (done < 6) L.push(['mom', '（從廚房跑出來）小齒，吐司帶著，路上吃！']);
        if (done < 7) L.push(['narr', '（小齒手上抓著襪子，就被爸爸牽出門了）']);
        if (done < 8) L.push(['narr', '（鞋子的魔鬼氈還沒黏好，啪嗒、啪嗒……）']);
        if (done < 6) layer.innerHTML = '<img class="wk-carry" src="' + P('toast') + '" alt="" draggable="false">';
        await say(L);
        layer.innerHTML = '';
        S0.t = CFG.severeOut; drawClock(S0.t);
        await bg('wake_road', 500);   // 12-14 家長：這一幕已經走到路上了
        await say([['narr', '（路上，小齒越走越慢……）'], ['dad', '小齒，你怎麼了？'], ['kid', '（小聲）今天要上台介紹我做的齒輪玩具……我怕講錯，大家會笑我。'],
          ['dad', '原來你在擔心這個。有點緊張，對不對？'], ['kid', '嗯……'],
          ['dad', '講錯了也沒關係，老師和同學會幫你。我們邊走邊練習一次！'], ['kid', '好……我想試試看！']]);
        await bg('wake_door', 400); mom(true);
        await say([['narr', '（小齒和爸爸走遠了，小齒媽媽從廚房走出來，站在玄關）']]);
        var st = stats(), M = [];
        if (st) M.push(['mom', name + '，你今天用了 ' + st + '，每種方法都能幫上忙！']);
        M.push(['mom', '今天真的好忙！可是' + name + '一直很努力幫小齒，謝謝你！']);
        if (!S0.dawdle) M.push(['mom', '難免有時候我們都做對了，但是孩子還沒準備好呀！']);
        M.push(['mom', '紅茶包和黃金珍珠都做好了，這是我們家的招牌喔！'], ['me', '小齒媽媽每天早上都要叫小齒起床，辛苦了！我相信小齒會越來越快的！']);
        await say(M);
      }
      function save(step) { if (o.onSave) o.onSave(step, { t: S0.t, refused: S0.refused, dawdle: S0.dawdle, used: Object.assign({}, S0.used), said: S0.said }); }
      function finish(end) {
        el.remove();
        resolve({ t: S0.t, end: end, used: Object.assign({}, S0.used), refused: S0.refused, dawdle: S0.dawdle, perfect: end === 'severe' && !S0.dawdle, done: done, greens: greens.slice() });
      }

      (async function run() {
        drawClock(S0.t); now(-2);
        for (var i = 0; i < done; i++) mark(i, 'ok');
        try {
          if (from < 1) {
            await bg('wake_door'); mom(false);
            await say([['narr', '（' + name + '來到小齒家的玄關，屋子裡傳來媽媽的聲音）']]);
            mom(true);
            await say([ ['mom', '小齒！要起床了！……唉，怎麼叫都叫不起來。'],
              ['mom', '咦？你就是陪小齒吃飯的那位朋友吧？' + name + '，謝謝你上次幫忙！'], ['me', '小齒媽媽好！土島的餐廳要開幕了，小莉想做黃金珍珠奶茶。'],
              ['mom', '我正要做金礦紅茶包和黃金珍珠，可是小齒還要上學，我忙不過來……'], ['me', '我來幫忙！讓小齒自己準備好，準時出門！'],
              ['mom', '太好了！這是早上清單。小齒的紅綠燈，會告訴你他現在的心情喔。'], ['mom', '紅燈是很想睡、在鬧脾氣；黃燈是分心了；綠燈就是準備好了。'],
              ['mom', '7 點 25 分以前要出門喔！我去廚房做珍珠了，拜託你囉！']]);
            hideTalk(); mom(false);
            save(1);
          }
          for (var k = done; k < TASKS.length; k++) {
            await task(k);
            if (k === 3) save(2);
            if (k === 7) save(3);
          }
          await nogo();
          hideTalk();
          await ending();
          finish(S0.t > CFG.leave ? 'light' : 'ok');
        } catch (err) {
          if (!err || !err.severe) { finish('error'); throw err; }
          await severeEnd();
          finish('severe');
        }
      })();
    });
  }

  window.CGPWake = { play: play, assets: assets, TASKS: TASKS, CFG: CFG, fmt: fmt };
})();
