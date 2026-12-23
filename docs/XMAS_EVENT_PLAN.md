# 聖誕節特別活動：聖誕老公公在地圖上送禮物

> 家長 2026-12-23 決定｜狀態：**版本 2026.12.23-533 已做好（`js/xmas.js`），12-24 上線**｜試玩 `#xmas-test`

## 1. 家長決定
- **活動期間：12-24 到 1-1**（看手機的日期 `store.today()`，含頭尾共 9 天）。期間外完全不出現，也不留任何畫面。
- **玩法**：聖誕老公公**從地圖最後一格出發，往回走**，跟孩子面對面走過來。孩子**經過或停在**他那一格，就算碰到。
- **禮物**：每個孩子**每天 1 次**，送一個神秘禮物盒，打開抽 7 種道具之一；**12-25～12-30 改送神祕寶箱**當大禮（家長 12-23 改版，見第 3 節）。
- 美術：今天畫 1 張聖誕老公公，透明背景放在地圖上。

## 2. 移動規則
- **起點**：每天第一次進地圖時，聖誕老公公出現在孩子**目前這張地圖的最後一格**；有分場景、分區域的地圖（例如水島的場景、長地圖的區域），用**孩子現在看得到的範圍**的最後一格，確保畫面上看得到他。
  - 如果最後一格就在孩子身後或同一格（例如已經走到終點），改站在**孩子旁邊**，點他就能拿禮物。
- **每次孩子前進之後**，聖誕老公公往回（朝孩子的方向）隨機走 1～3 格，有走路的小動畫，面向孩子。
- **碰到的判定**（每次移動後檢查）：
  - 孩子停在他那一格；或
  - 孩子這次移動**經過**他那一格；或
  - 兩人**擦身而過**（移動前孩子在他前面、移動後在他後面）。
  - 所有前進方式都算：6 面骰、12 面骰、溜冰鞋、翅膀、魔法鞋、無人機、傳送門跳過去也算。後退（命運卡）不算碰到，但聖誕老公公照樣走。
- **保證拿得到**：今天最後 1 次骰子擲完、前進道具也用完時還沒碰到，聖誕老公公就**搭雪橇飛到孩子身邊**（一個飛過來的小動畫），點他拿禮物。所以每天一定拿得到，只是早拿晚拿。
- **不打斷劇情**：碰到時先讓原本的格子事件（寶箱、機會、命運、小遊戲、劇情任務）照常跑完，再跳禮物視窗。
- **不出現的狀況**：今日冒險還沒出發；劇情暫停（今天的劇情冒險完成）、第 97 格尋寶書、第 100 格只搭專機、任務格擋住前進時，他改**站在孩子旁邊**，點他就給禮物（這些狀況孩子沒辦法走，不能讓孩子拿不到）。
- 聖誕老公公**不影響**任何格子事件，也不擋路，孩子停在他那格時格子事件照常。
- 碰到並拿完禮物後，他揮手說再見、淡出，今天不再出現；隔天再從最後一格出發。

## 3. 禮物（家長 12-23 改版：神秘禮物盒）
- 聖誕老公公送的是一個 **🎁 神秘禮物盒**（`images/xmas/gift.webp`）。視窗先出現禮物盒，孩子**點一下打開**（盒子搖一搖、蓋子彈開、閃光），才看到裡面是什麼。減少動態效果時直接顯示內容。

| 日期 | 禮物盒裡面 |
|---|---|
| 12-24、12-31、1-1 | 從這 7 種抽 1 個（機率平均，各 1/7）：⭐ 能量星星 10 顆、🎲 6 面骰 ×1（`d6`）、🎲 12 面骰 ×1（`d12`）、🛼 溜冰鞋 ×1（`skates`）、🧲 寶物磁鐵 ×1（`magnet`）、🥇 好運金牌 ×1（`luckyMedal`）、🛡️ 防護罩 ×1（`shield`） |
| **12-25～12-30** | 🎁 **神祕寶箱 ×1**（跟神諭祝福一樣，免黃金鑰匙，`giftMysteryChest`） |

- 每個孩子每天 1 次（不變）。
- 星星直接加，星星帳記「聖誕老公公的禮物」；道具放背包；寶箱放寶箱庫存。
- **不算**寶物商店的每週件數，也不受「同款持有 2 件」限制（那只限商店購買）。
- 不改每日 3 骰、小遊戲 1 次、道具價格和每日道具次數等既有規則。
- 視窗：聖誕老公公的圖＋台詞＋禮物盒 →（點開）→ 內容的道具圖示和名稱，按「謝謝聖誕老公公！」收下。
  - 送禮：「呵呵呵！`{child.name}`，聖誕快樂！這是送你的神秘禮物，打開看看！」
  - 12-25：「呵呵呵！`{child.name}`，聖誕快樂！今天是聖誕節，禮物盒裡有特別的驚喜喔！」
  - 雪橇飛過來時：「呵呵呵！`{child.name}`，我搭雪橇趕來了！聖誕快樂！」
- 美術：`art_inbox/xmas/gift_v1.jpg`（家長 12-23 交件，紅色禮物盒、金色緞帶、冬青葉和小鈴鐺，旁邊有金色閃光）。只去除和外框相連的白底 → `images/xmas/gift.webp`（360×360、約 21 KB，閃光保留）。放進 `SHELL`。

## 4. 美術（聖誕老公公；禮物盒見第 3 節）
- 規格：正方形 1024×1024、純白背景、不要文字；全身、四分之三側面朝左邊走（程式需要面向右邊時用 CSS 左右翻轉）。
- 交件放 `art_inbox/xmas/`。審查後**只去除和外框相連的白底**（跟地圖上其他角色一樣用透明背景；鬍子、手套、白毛邊這些白色在角色裡面，不會被去掉），縮成約 400 px 高 → `images/xmas/santa.webp`。

```text
Cute chibi 3D game character illustration for a children's mobile board game, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm cheerful colors, clean silhouette readable at small size, single character, full body, centered, generous white space around, no text, no letters, no numbers, plain white background, square 1024x1024.
A jolly chubby Santa Claus walking toward the left in a three-quarter side view: red suit and hat with fluffy white trim, a big fluffy white beard, rosy cheeks, round little glasses, black belt with a gold buckle, black boots. He carries a big brown gift sack over his shoulder with a few colorful wrapped presents peeking out of the top, and waves hello with his other hand, smiling warmly with a "ho ho ho" happy expression. Friendly and gentle, not scary. Small soft shadow under his feet.
```

中文：Q 版 3D 黏土風、純白背景、不要文字；胖胖的聖誕老公公全身、四分之三側面朝左走；紅衣紅帽配白色毛邊、大白鬍子、紅臉頰、小圓眼鏡、金扣黑腰帶、黑靴子；肩上扛著棕色大禮物袋，袋口露出幾個彩色禮物；另一手揮手打招呼，笑呵呵的，親切不嚇人；腳下有淡淡的影子。

- **12-23 第 1 版交件**：`art_inbox/xmas/santa_v1.jpg`（2000×2000）。朝左走、揮手、扛禮物袋（多了拐杖糖），綠手套，沒有文字，風格符合。已去背（只去除和外框相連的白底，鬍子、毛邊保留），地上的白色陰影改成淡淡的半透明影子 → `images/xmas/santa.webp`（333×420、約 32 KB）。家長另請 Gemini 去掉陰影。
- **12-23 第 2 版定稿**：`art_inbox/xmas/santa_v2.jpg`，Gemini 去掉地上陰影，臉、衣服、禮物袋都沒走樣。同樣只去除和外框相連的白底 → 取代 `images/xmas/santa.webp`（342×420、約 30 KB，活動還沒上線所以沿用檔名）。

## 5. 程式備註（給工作對話）
- 新檔案建議 `js/xmas.js`（`CGPXmas`），日期判斷集中一個函式 `xmasActive(date)`、`xmasBigDay(date)`（12-25），方便測試，明年改日期也只改一處。
- 存檔：`player.xmas = { date: 'YYYY-MM-DD', pos: 格子, got: true/false }`，`migrate()` 補 `null`。只存當天，隔天重來。
- 地圖上用現有 `water-npc` 類的地圖角色樣式擺，`z-index` 在孩子棋子下面一點，不擋住點格子。
- 圖片在金島就會用到，放進 `SHELL`（約 50 KB 以內）。活動結束後明年可以沿用。
- 測試開關：`#xmas-test`（或 `window.__cgpXmasDate = '2026-12-25'`）假裝今天是活動日，方便家長和 E2E 試；E2E 的既有測試要能關掉聖誕老公公（日期不在活動期間就不會出現，測試預設日期要避開 12-24～1-1，或加 `window.__cgpNoXmas`）。
- 單元測試：活動日期判斷（12-23 否、12-24 是、1-1 是、1-2 否）；碰到判定（停在同格、經過、擦身而過、後退不算）；每天只送 1 次；12-24／12-31／1-1 從 7 種抽、12-25～12-30 送神祕寶箱；最後 1 次後雪橇保證送達。
- 升 `CACHE` 和 `APP_VERSION`。

## 6. 實作（版本 2026.12.23-533）
- **存檔邏輯 `js/game.js`**：`xmasActive(date)`、`xmasBigDay(date)`、`XMAS_GIFTS`、`xmasHit(s, from, far, forward)`（純函式）；`store.xmasDate()`（`__cgpXmasDate` 優先）、`xmasOn()`（`__cgpNoXmas` 關掉）、`xmasState(childId, { island, last, pos })`、`xmasAfterMove(childId, { island, from, to, far, forward })`、`xmasSleigh(childId)`、`xmasGive(childId)`。
- **存檔欄位**：`player.xmas = { date, island, pos, beside: ''|'end'|'sleigh', met, got }`（`store.js` 清理；沒有就是 `null`）。`met`＝碰到了還沒打開禮物（關掉 App 再開，進地圖會再跳）。
- **往回走**：沒碰到就走 1～3 格；走到孩子那格或走過頭＝擦身而過也算碰到；後退的那一次只走到孩子前一格（不算碰到）。
- **地圖 `js/xmas.js`**：`renderMap` 畫在格子旁邊（`z-index` 1990，在格子上、棋子下）；面向孩子（圖朝左，孩子在右邊就翻轉）。站在旁邊的狀況：`end`（最後一格在身後或同一格）、`sleigh`（雪橇飛來）、碰到了（`met`）、沒辦法走（劇情暫停 `fireRestToday`、尋寶書 `bookPage`、只搭專機 `pilotOnly`／`flightReady`、任務格 `waterTaskHere`、重玩詢問 `replayHold`）。今日冒險還沒出發不出現。
- **移動**：`playMove` 先記下位置，`playMoveRun`（原本的流程）記下 `ui.lastMove`，演完再 `XMAS.after`：路徑（含礦車 `extraPath`）往前最遠的格子算經過；傳送門、潛水艇沒有路徑也算往前；換島、新的一輪照新地圖重算。
- **禮物視窗**：等畫面不忙（事件視窗、劇情對話、點點晚安、通關畫面都關了）才跳；點禮物盒打開（搖一搖、亮光）才看到內容；減少動態效果直接顯示。點點的晚安提醒會等聖誕老公公說完、送完再跳。
- **說話泡泡**固定在畫面下方（不跟地圖縮放）：點遠處的他「我在第 N 格，走過來碰到我，就送你神秘禮物！」、雪橇飛來「我搭雪橇趕來了！」。
- **試玩 `#xmas-test`**（設定頁土島試玩列表也有連結）：選 12-24／12-25／12-31／1-1 假裝今天是那天（存在這個分頁的 sessionStorage，關掉 App 恢復）、取消、「今天的聖誕老公公重來（所有孩子）」。禮物會真的放進背包。地圖上方顯示「🎄 聖誕試玩：假裝今天是 12-25」。
- **測試**：單元測試「聖誕節特別活動」；E2E「聖誕節特別活動」（`xmas: true`，時鐘固定 12-24），其他 E2E 預設 `window.__cgpNoXmas`。
