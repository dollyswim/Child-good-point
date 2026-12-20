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
| 今天的免費次數已用完 | 其他 4 島變灰，阿翔說「今天的專機飛過囉，明天再來載你！」；「回土島第 0 格」仍可選。以後做專機加班票，加一個「付 300 元加班」選項 |
| 拿掉的舊行為 | 擲骰自動從土島走到金島的換島（土島→金島不再有骰子換島） |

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
- 小遊戲成就看「單局結果」，和 catch5/catch10、fish20/fish90、lavaEasy/Hard/King 同一類；分類用 `minigame`（沒有的話比照既有小遊戲成就的分類）。
- 徽章圖對應：在 `app.js` 的 `BADGE_IMG` 加 `images/badges/badge_<代碼>.webp`。徽章圖屬於成就頁，比照既有徽章處理快取。

### 徽章美術提示詞

**共同規格**：比照現有徽章（附 `images/badges/badge_waterHero.webp`、`images/badges/badge_fireHero.webp`、`images/badges/badge_lavaKing.webp` 當參考），正方形 1024×1024，**純白背景**（沒有透明格子、沒有光暈、沒有地面陰影），徽章本身**沒有文字**；霧面黏土質感 3D，和其他成就徽章同一種風格。土島的主色是**沙黃、陶土橘、綠洲綠**。`badge_marsMeet` 另附尼尼的角色圖 `images/earth/npc/nini_happy.webp` 當參考。

| 檔名 | 成就 | 中文 | English |
|---|---|---|---|
| badge_earthClear1 | ⛰️ 土島通關 | 一枚圓形的金色徽章，外圈是沙黃色緞帶，中間是一間可愛的綠洲餐廳（圓圓的陶土屋頂、門口掛著開幕彩帶），旁邊有一小片湖水和兩棵椰子樹，上方飄著幾片彩色紙花 | A round golden badge with a sandy-yellow ribbon around the rim; in the center a cute oasis restaurant (round terracotta roof, opening ribbons over the door), a small lake and two palm trees beside it, a few colorful confetti pieces floating above |
| badge_earthHero | 🍳 土島小英雄 | 一枚圓形的金色徽章，外圈是沙黃色緞帶和小星星，中間是一個冒著熱氣的平底鍋，鍋子上方有一顆亮亮的金色星星，四周圍著小小的飛機、購物籃、湯碗、行李箱圖案 | A round golden badge with a sandy-yellow ribbon and little stars around the rim; in the center a steaming frying pan with a bright golden star above it, surrounded by tiny icons of a plane, a shopping basket, a soup bowl and a suitcase |
| badge_flightCadet | 🪪 飛行學員 | 一枚圓形的金色徽章，外圈是天空藍緞帶，中間是一張圓角的學員證卡片，卡片上有一對金色飛行翅膀和一個小小的飛機剪影（卡片上沒有文字） | A round golden badge with a sky-blue ribbon around the rim; in the center a rounded cadet ID card with a pair of golden pilot wings and a small airplane silhouette on it (no text on the card) |
| badge_fiveClear | 🏆 五島全通 | 一枚比較大、比較華麗的圓形金色徽章，外圈有五色緞帶（金、綠、藍、紅、沙黃各一段），中間是一座金色獎盃，獎盃周圍圍著五座小小的島（金色、綠色、藍色、紅色火山、沙黃色），上方一頂小皇冠 | A larger, fancier round golden badge with a five-color ribbon around the rim (gold, green, blue, red and sandy-yellow segments); in the center a golden trophy ringed by five tiny islands (gold, green, blue, red volcano, sandy-yellow), a small crown above |
| badge_marsMeet | 👽 火星奇遇 | 一枚圓形的金色徽章，外圈是陶土橘紅色緞帶，中間是紅色沙丘上一座圓頂的小基地（白色圓頂、亮著的小窗），基地旁邊**探出一隻小小的尼尼**（照附上的尼尼參考圖，可愛、在揮手打招呼），背景有一顆紅色的小星球和幾顆小星星 | A round golden badge with a terracotta-red ribbon around the rim; in the center a small domed base on red sand dunes (white dome, glowing little windows), with **a tiny Nini peeking out beside the base** (follow the attached Nini reference, cute, waving hello), a small red planet and a few little stars in the background |
| badge_flightFocus | 🎯 專注飛行 | 一枚圓形的金色徽章，外圈是天空藍緞帶，中間一架圓胖的小飛機穿過最後一個金環、正飛向一面方格終點旗，飛機前方有一個小小的準心圖案，表示專心、自己完成 | A round golden badge with a sky-blue ribbon around the rim; in the center a chubby little plane flying through the last golden ring toward a checkered finish flag, a small crosshair mark in front of the plane to show focus and doing it alone |
| badge_flightEasy | ✈️ 金環小飛手 | 一枚圓形的**銀色**徽章，外圈是天空藍緞帶，中間一架圓胖的小飛機正穿過一個金環，後面拖著一條白色的雲線 | A round **silver** badge with a sky-blue ribbon around the rim; in the center a chubby little plane flying through a golden ring, trailing a white cloud line |
| badge_flightKing | 🛩️ 王牌飛行員 | 一枚圓形的**金色**徽章，外圈是天空藍緞帶和小星星，中間一架圓胖的小飛機一口氣穿過三個排成一排的金環，飛機上方一頂小皇冠 | A round **golden** badge with a sky-blue ribbon and little stars around the rim; in the center a chubby little plane flying through three golden rings in a row, a small crown above the plane |
| badge_marketEasy | 🧺 補貨小幫手 | 一枚圓形的**銀色**徽章，外圈是綠洲綠緞帶，中間一個裝滿蔬果的購物籃（紅蘿蔔、蘋果、牛奶瓶），籃子旁邊一個綠色勾勾 | A round **silver** badge with an oasis-green ribbon around the rim; in the center a shopping basket full of groceries (carrot, apple, milk bottle), a green check mark beside it |
| badge_marketKing | ⚡ 快手店長 | 一枚圓形的**金色**徽章，外圈是綠洲綠緞帶和小星星，中間一個裝得滿滿、快要溢出來的購物籃，旁邊有一道黃色閃電，籃子上方一頂小皇冠 | A round **golden** badge with an oasis-green ribbon and little stars around the rim; in the center an overflowing shopping basket with a yellow lightning bolt beside it, a small crown above the basket |
| badge_restoEasy | 🍽️ 午餐小幫手 | 一枚圓形的**銀色**徽章，外圈是陶土橘緞帶，中間一個托盤，上面放著一碗冒熱氣的蔬菜湯、一支湯匙和一條摺好的餐巾 | A round **silver** badge with a terracotta-orange ribbon around the rim; in the center a tray holding a steaming bowl of vegetable soup, a spoon and a folded napkin |
| badge_restoKing | 👩‍🍳 午餐救星 | 一枚圓形的**金色**徽章，外圈是陶土橘緞帶和小星星，中間一頂白色廚師帽，後面疊著三個冒熱氣的湯碗，廚師帽上方一頂小皇冠 | A round **golden** badge with a terracotta-orange ribbon and little stars around the rim; in the center a white chef hat with three steaming soup bowls stacked behind it, a small crown above the hat |

> 一般挑戰用銀色、王者挑戰用金色＋小皇冠，讓孩子一眼看出等級差別。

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
