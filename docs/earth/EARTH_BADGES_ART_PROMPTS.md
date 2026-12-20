# 土島成就徽章＋小遊戲道具＋第 100 格阿翔專機（2026-12-20 家長定案）

> 這份文件分三部分：一、土島小遊戲道具；二、第 100 格全通後只能搭阿翔專機；三、土島成就（12 個）與徽章美術提示詞。
> 本對話只整理規格，**程式由工作對話照這份文件做**。
> 交件請放 `art_inbox/earth/badges/`，檔名用表格裡的名字；收齊後照慣例檢查白底、大小統一，給家長看過再換上。

---

## 一、土島小遊戲道具

| 道具 | 效果 | 規則 |
|---|---|---|
| 🧺 **萊莫的購物籃**（新增，代碼建議 `lemoBasket`） | 多玩一局「萊莫的快手補貨」或「小莉的忙碌午餐」，孩子自己選 | 50 點；商店販售，神祕寶箱 5%（`MYSTERY_POOL` 權重 50，`island: 'earth'`，土島開放後才會出現）；每天最多用 1 個；只能選已解鎖的遊戲（快手補貨要過 `list65`、忙碌午餐要過 `resto3`）；圖片沿用 `images/earth/market/basket.webp` |
| 🪪 **飛行學員證**（已有 `bag.flightPass`） | 在土島**每天可以多玩 1 次飛行學院** | 不消耗；不占每日 1 次小遊戲；給星照飛行學院原本規則（金環數＋寶箱） |

- 比照其他島的小遊戲加碼道具：金島 starCall、木島 pineHide、水島 bubbleNet、火島 lavaShoes。
- 新欄位（例如 `flightPassDay`、`basketDay`）在 `migrate()` 補預設值。

## 二、第 100 格全通後：只能搭阿翔專機

| 情況 | 做法 |
|---|---|
| 全通後走到（或停在）土島第 100 格 | **不能擲骰**；阿翔主動問「{child.name}，今天要坐專機去哪裡？」，5 個選項：**金島、木島、水島、火島、回土島第 0 格** |
| 飛去其他 4 島 | 用掉每天 1 次的免費專機（和五島全通跨島交通同一個次數） |
| **回土島第 0 格** | **隨時免費，不算次數**（家長 12-20），所以不會卡在第 100 格 |
| 今天的免費次數已用完 | 其他 4 島**不變灰**，改顯示「🎫 加班 300 元」；「回土島第 0 格」仍免費可選 |
| ✈️ **專機加班**（`COIN_ECONOMY_PLAN.md` 十三，家長 12-16） | 同一天第 2 次起，**每次 300 島嶼幣**（`p.coins`）。點了先跳確認卡：阿翔「今天的免費專機飛過囉！要付 300 元請我加班嗎？」＋目前島嶼幣，按「付 300 元出發」才扣錢、出發；按「明天再說」不扣。島嶼幣不夠：按鈕變灰，寫「還差 N 元」，阿翔說「今天的專機飛過囉，明天再來載你！」。扣錢用既有的加扣島嶼幣函式（不夠就不扣），寫物品紀錄（`_logItem`，原因「專機加班」）；只用整數、不會變負數。加班不改 `flyDay`，每天可加班不限次數（每次都付 300）。 |
| 拿掉的舊行為 | 擲骰自動從土島走到金島的換島（土島→金島不再有骰子換島） |

- 程式現況：`crossRoutes` 已有 `pilot` 路線和 `p.flyDay`（每天免費 1 次）、`takeRoute` 免費用完會丟錯；這批要加「回第 0 格」、加班付費、第 100 格不能擲骰、阿翔主動問。
- 素材可用既有的 `gold_airfield`、`gold_to_earth_fly`（反向飛行時翻轉或沿用），不另畫新圖。
- 台詞用 `child.name`，不要用「冒險者」。

## 三、土島成就（12 個）

### 成就規格

| # | 代碼 | 圖示 | 名稱 | 條件 | 狀態 |
|---|---|---|---|---|---|
| 1 | earthClear1 | ⛰️ | 土島通關 | 走完 100 格，綠洲餐廳正式開幕 | 已有，缺美術 |
| 2 | earthHero | 🍳 | 土島小英雄 | 完成飛行學院、超市、料理教室、餐廳、四島之旅 | 已有，缺美術 |
| 3 | flightCadet | 🪪 | 飛行學員 | 完成三項入門訓練，拿到飛行學員證 | 已有，缺美術 |
| 4 | fiveClear | 🏆 | 五島全通 | 五座島都通關（稱號是「五島冒險王」） | 已有，缺美術 |
| 5 | marsMeet | 👽 | 火星奇遇 | 完成第 0 格火星前進基地，並遇到火星生物（尼尼）（家長 12-20） | **新增** |
| 6 | flightFocus | 🎯 | 專注飛行 | 飛行訓練最後一關（第 40 格訓練三：綜合飛行），成功穿越所有金環並抵達終點，過程沒有阿翔幫忙（家長 12-20） | **新增** |
| 7 | flightEasy | ✈️ | 金環小飛手 | 飛行學院一般挑戰，3 個金環全過 | **新增** |
| 8 | flightKing | 🛩️ | 王牌飛行員 | 飛行學院王者挑戰，3 個金環全過 | **新增** |
| 9 | marketEasy | 🧺 | 補貨小幫手 | 快手補貨一般挑戰，3 關全過 | **新增** |
| 10 | marketKing | ⚡ | 快手店長 | 快手補貨王者挑戰，單局拿對 12 樣以上 | **新增** |
| 11 | restoEasy | 🍽️ | 午餐小幫手 | 忙碌午餐一般挑戰，3 關全過 | **新增** |
| 12 | restoKing | 👩‍🍳 | 午餐救星 | 忙碌午餐王者挑戰，單局 12 份以上 | **新增** |
| 之後 | littleChef | 🍲 | 小小主廚 | 我的餐廳營業累計 5 次 | 等我的餐廳做好再加 |

- 第 5 個「火星奇遇」、第 6 個「專注飛行」家長 12-20 定案。
- 「火星奇遇」的判斷：**第 0 格要整段演完**（家長 12-20）。第 0 格的順序是：火箭降落過場 → 蓋前進基地（建造、接線、日夜）→ 尼尼探頭（發現火星生物）→ 第二章「原來這裡是土島」。程式裡 `story.earthBase` 是在第二章演完、`finishEarthBase` 時才記下（`js/earth.js` `earthWelcome`），所以檢查 `story.earthBase` 就等於整段演完、遇到尼尼。只蓋好基地、中途離開（只有 `earth.base`）**不算**。已經完成第 0 格的舊存檔直接算達成。
- 新成就只在 `earthOn` 時加入（比照 `flightCadet`）。「專注飛行」的判斷：訓練三（`flight3`，`js/flight/` 任務版）結算時 `won` 為真、`rescued` 為假、`assists === 0`（阿翔遙控拉回 0 次），而且金環全部通過；要把這三個結果傳給 store，記一個新欄位（例如 `stats.flightFocus`，`migrate()` 補 false）。第一次沒達成，之後用任務逐格重玩訓練三再挑戰也算；舊紀錄不補算。
- 小遊戲成就看「單局結果」，和 catch5/catch10、fish20/fish90、lavaEasy/Hard/King 同一類；分類用 `collect`（和 fish20、lavaKing 一樣，成就頁顯示紫色）。
- 徽章圖對應：在 `app.js` 的 `BADGE_IMG` 加 `images/badges/badge_<代碼>.webp`。徽章圖屬於成就頁，比照既有徽章處理快取。

### 徽章美術提示詞

**共同規格**：正方形 1024×1024，**純白背景**（沒有透明格子、沒有光暈、沒有地面陰影），圓形徽章、**粗粗的立體外框圈**，徽章本身**沒有文字**；霧面黏土質感 3D，和現有成就徽章同一種風格。外框顏色照成就分類（2026-12-20 家長確認）：
- **冒險類（6 張）＝綠色外框**，比照 `badge_waterHero`、`badge_woodHero`、`badge_dongdongFriend`、`badge_goldClear1`。
- **小遊戲（6 張）＝紫色外框、深紫色底**，比照 `badge_lavaEasy`、`badge_lavaKing`、`badge_fish20`、`badge_fish90`；一般挑戰和王者挑戰用畫面內容區分，**王者挑戰加一頂小皇冠**（像 `badge_lavaKing`），不用銀色／金色區分。
- 中間圖案的底色用土島的**沙黃、陶土橘、綠洲綠**（小遊戲徽章底是深紫，可以點綴小星星）。

| 檔名 | 成就 | 參考圖 | 中文 | English |
|---|---|---|---|---|
| badge_earthClear1 | ⛰️ 土島通關 | `finale_front` | 綠色外框，中間沙黃色底，一間可愛的綠洲餐廳（圓圓的、長滿青草的陶土屋頂，門口掛著開幕彩帶和小燈串），旁邊一小片湖水和兩棵椰子樹，上方飄著幾片彩色紙花 | Green rim; sandy-yellow center with a cute oasis restaurant (round terracotta building with a grassy roof, opening ribbons and little string lights over the door), a small lake and two palm trees beside it, a few colorful confetti pieces floating above |
| badge_earthHero | 🍳 土島小英雄 | — | 綠色外框，中間沙黃色底，一個冒著熱氣的平底鍋，鍋子上方一顆亮亮的金色星星，四周圍著小小的飛機、購物籃、湯碗、行李箱圖案 | Green rim; sandy-yellow center with a steaming frying pan, a bright golden star above it, surrounded by tiny icons of a plane, a shopping basket, a soup bowl and a suitcase |
| badge_flightCadet | 🪪 飛行學員 | `maint_plane` | 綠色外框，中間天空藍底，一張圓角的學員證卡片，卡片上有一對金色飛行翅膀和一架小小的黃色飛機（卡片上沒有文字） | Green rim; sky-blue center with a rounded cadet ID card showing a pair of golden pilot wings and a tiny yellow plane (no text on the card) |
| badge_fiveClear | 🏆 五島全通 | — | 綠色外框，外框上點綴五顆小寶石（金、綠、藍、紅、沙黃），中間金色獎盃，獎盃周圍圍著五座小小的島（金色、綠色森林、藍色海洋、紅色火山、沙黃色綠洲），上方一頂小皇冠；整體比其他徽章華麗一點 | Green rim decorated with five small gems (gold, green, blue, red, sandy-yellow); in the center a golden trophy ringed by five tiny islands (gold, green forest, blue sea, red volcano, sandy oasis), a small crown above; a bit fancier than the other badges |
| badge_marsMeet | 👽 火星奇遇 | `nini_happy`、`base_habitat` | 綠色外框，中間紅色沙丘、淡粉色天空，一座白色和橘色的圓頂小基地（亮著的小窗），基地旁邊**探出一隻小小的尼尼**（耳朵大大的狐狸、戴飛行護目鏡、綠色領巾，可愛、揮手打招呼），天上一顆紅色小星球和幾顆小星星 | Green rim; red sand dunes under a pale pink sky in the center, a white-and-orange domed base with glowing little windows, and **a tiny Nini peeking out beside it** (big-eared fox with pilot goggles and a teal scarf, cute, waving hello), a small red planet and a few little stars in the sky |
| badge_flightFocus | 🎯 專注飛行 | `maint_plane` | 綠色外框，中間天空藍底，一架圓胖的黃色小飛機穿過最後一個金環、正飛向一面方格終點旗，飛機前方一個小小的準心圖案，表示專心、自己完成 | Green rim; sky-blue center with a chubby yellow plane flying through the last golden ring toward a checkered finish flag, a small crosshair mark in front of the plane to show focus and doing it alone |
| badge_flightEasy | ✈️ 金環小飛手 | `maint_plane` | 紫色外框、深紫色底，一架圓胖的黃色小飛機正穿過一個金環，後面拖著一條白色雲線，旁邊幾朵小白雲 | Purple rim, deep purple background; a chubby yellow plane flying through one golden ring, trailing a white cloud line, a few small white clouds around |
| badge_flightKing | 🛩️ 王牌飛行員 | `maint_plane` | 紫色外框、深紫色底，一架圓胖的黃色小飛機一口氣穿過三個排成一排的金環，**飛機上方一頂小皇冠**，四周點綴小星星 | Purple rim, deep purple background; a chubby yellow plane flying through three golden rings in a row, **a small crown above the plane**, little stars around |
| badge_marketEasy | 🧺 補貨小幫手 | `basket` | 紫色外框、深紫色底，一個紅色購物籃裝滿東西（紅蘿蔔、蘋果、牛奶瓶），籃子旁邊一個綠色勾勾 | Purple rim, deep purple background; a red shopping basket full of groceries (carrot, apple, milk bottle), a green check mark beside it |
| badge_marketKing | ⚡ 快手店長 | `basket` | 紫色外框、深紫色底，一個裝得滿滿、快要溢出來的紅色購物籃，旁邊一道黃色閃電，**籃子上方一頂小皇冠** | Purple rim, deep purple background; an overflowing red shopping basket with a yellow lightning bolt beside it, **a small crown above the basket** |
| badge_restoEasy | 🍽️ 午餐小幫手 | `bowl_soup` | 紫色外框、深紫色底，一個托盤上放著一碗冒熱氣的蔬菜湯（陶土碗）、一支湯匙和一條摺好的餐巾 | Purple rim, deep purple background; a tray holding a steaming bowl of vegetable soup (terracotta bowl), a spoon and a folded napkin |
| badge_restoKing | 👩‍🍳 午餐救星 | `bowl_soup` | 紫色外框、深紫色底，一頂白色廚師帽，後面疊著三碗冒熱氣的蔬菜湯，**廚師帽上方一頂小皇冠** | Purple rim, deep purple background; a white chef hat with three steaming bowls of vegetable soup stacked behind it, **a small crown above the hat** |

> **收件進度（2026-12-20）**：**12 張全部收齊、家長審查通過**，原圖在 `art_inbox/earth/badges/`（1024×1024 webp、純白背景）。放進遊戲時：裁掉四周白邊後統一大小（`badge_marketKing` 徽章只佔畫面 90%，其他 93～96%），再照既有徽章規格轉成 `images/badges/badge_<代碼>.webp`。

### 交件清單（12 張）
| 檔名 | 類型 | 用在 |
|---|---|---|
| badge_earthClear1 | 徽章 1024 | 土島通關 |
| badge_earthHero | 徽章 1024 | 土島小英雄 |
| badge_flightCadet | 徽章 1024 | 飛行學員 |
| badge_fiveClear | 徽章 1024 | 五島全通 |
| badge_marsMeet | 徽章 1024 | 火星奇遇 |
| badge_flightFocus | 徽章 1024 | 專注飛行 |
| badge_flightEasy | 徽章 1024 | 金環小飛手 |
| badge_flightKing | 徽章 1024 | 王牌飛行員 |
| badge_marketEasy | 徽章 1024 | 補貨小幫手 |
| badge_marketKing | 徽章 1024 | 快手店長 |
| badge_restoEasy | 徽章 1024 | 午餐小幫手 |
| badge_restoKing | 徽章 1024 | 午餐救星 |

## 四、專機通用過場（1 張飛行圖，家長 12-20）

土島第 100 格搭阿翔專機飛去金、木、水、火島，以及回土島第 0 格，都共用這一張圖。

- **程式現況（版本 505）**：用家長新畫的五島地圖（沒有紅筆標記的版本，`images/earth/trip/pilot_route_map.webp`；有紅筆的那張當尋寶書封面）。程式在圖上畫白色虛線航線、目的地發光圈和「前往○島」小旗子，阿翔＋孩子角色的圓形頭像沿著航線飛過去（`js/app.js` 的 `PILOT_ROUTE`、`pilotRouteScene`）。
- **正式圖到貨後**：在 `PILOT_ROUTE.art` 填上新圖路徑，照新圖校正五座島的百分比座標 `pts`。航線、目的地發光和小旗子照樣由程式加，所以一張圖就能用在每座島。專機改用圖裡畫的那架（輕輕上下晃），不再用圓形頭像沿線飛。
- **孩子的角色**：圖裡阿翔的後座留空，程式把孩子選的冒險夥伴疊在後座（和其他過場一樣）。
- **交件**：`art_inbox/earth/trip/pilot_route_fly.webp`，直式 **1080×1440（3:4）**，和 `gold_to_earth_fly` 同畫風、同一架飛機。

| 檔名 | 用途 | 參考圖 | 中文描述 | 英文提示詞 |
|---|---|---|---|---|
| pilot_route_fly | 專機通用過場（飛行中） | `gold_to_earth_fly`（畫風、飛機、阿翔）、`book_cover`（五島位置） | 黏土 3D 可愛畫風，粉橘色黃昏天空、柔軟雲海。從高空斜斜往下看到五座浮在雲海上的小島，**位置照尋寶書封面**：左上火島（冒煙的小火山、岩漿）、右上水島（紅白燈塔、浪花、木棧橋）、正中央土島（綠洲餐廳：圓圓的陶土屋頂長滿青草，旁邊小湖和椰子樹、小跑道）、左下金島（金色城堡、齒輪、金礦）、右下木島（大樹、樹屋、蘑菇）。五座島**大小差不多、彼此分開、中間留雲海空間**（程式要在島和島之間畫航線）。畫面上方三分之一，阿翔駕駛藍色小飛機（同 `gold_to_earth_fly` 那架：藍白機身、金色螺旋槳、透明座艙），揮手微笑，**後座空著**。不要文字、不要虛線航線、不要箭頭（程式會畫）。 | Clay 3D cute style, soft peach-pink sunset sky over fluffy cloud sea. A high-angle view of five small floating islands on the clouds, **placed like a treasure map**: top-left Fire Island (small smoking volcano with lava), top-right Water Island (red-and-white lighthouse, splashing waves, wooden pier), center Earth Island (an oasis restaurant with a round terracotta grass-topped roof, a small lake, palm trees and a tiny runway), bottom-left Gold Island (golden castle, gears, gold ore), bottom-right Wood Island (big tree, treehouse, mushrooms). The five islands are **similar in size, clearly separated, with open cloud space between them**. In the upper third, pilot Ah-Xiang flies the same little blue plane as in the reference (blue-and-white body, golden propeller, clear cockpit), smiling and waving, **with an empty rear seat**. No text, no dashed route lines, no arrows. Portrait 3:4. |
