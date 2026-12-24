# 土島新玩法成就（8 個）：尋寶書、小小職人、我的餐廳

> 家長 2026-12-23 定案｜狀態：**版本 2026.12.24-534 已做好**（8 張徽章 12-24 審查通過、已接進 `BADGE_IMG`）
> 接續 `docs/earth/EARTH_BADGES_ART_PROMPTS.md`（土島原本 12 個成就，12-20 已上線）。本對話只整理規格，**程式由工作對話照這份文件做**。
> 交件請放 `art_inbox/earth/badges2/`，檔名用表格裡的名字。

## 一、成就規格

| # | 代碼（建議） | 圖示 | 名稱 | 條件 | 分類／外框 |
|---|---|---|---|---|---|
| 1 | `foodTrip` | 📖 | **美食之旅** | 開幕大餐尋寶書 4 頁（火、水、木、金）全部走完 | 冒險 `adventure`／綠框 |
| 2 | `wakeGear` | ⏰ | **叫醒小齒** | 尋寶書金島頁第 10 格幫小齒起床、出門上學（`js/wake.js` 完成） | 冒險 `adventure`／綠框 |
| 3 | `proFirst` | 🧑‍🍳 | **第一天上工** | 第一次完成小小職人打工（任何職業，拿到薪水） | 收集 `collect`／紫框 |
| 4 | `proAll` | 🎒 | **全能小職人** | 做過 **5 種不同的**小小職人職業 | 收集 `collect`／紫框 |
| 5 | `restoOpen` | 🍽️ | **小老闆開張** | 第一次完成「開餐廳日」營業（到結算畫面） | 收集 `collect`／紫框 |
| 6 | `restoFull` | 🎉 | **客滿啦！** | 同一天營業**招待 5 位客人**（5 位都有出餐，結算的 `buyers` 等於 5） | 收集 `collect`／紫框 |
| 7 | `michelin` | ⭐ | **米其林餐廳** | 菜單上 **5 樣料理都賣出過**（火燒石板烤肉、森林榛果蛋糕、深海章魚燒、黃金珍珠奶茶、土島田園蔬菜湯，代號 `BIZ.ORDER` 的 bbq、cake、tako、tea、soup；可以分好幾天累計） | 收集 `collect`／紫框 |
| 8 | `restoRich` | 💰 | **生意興隆** | 餐廳營業累計賺 **300 島嶼幣**（每次結算的 `profit`＝收入－水電瓦斯，加總） | 收集 `collect`／紫框 |

- 家長 12-23：從 11 個建議裡選定以上 8 個；「尋寶書冒險家」改名「**美食之旅**」；「料理三寶」改成「**米其林餐廳**」（5 樣料理都賣出過）。沒選的：黃金珍奶大師、打工存錢筒、聖誕好朋友。
- `EARTH_BADGES_ART_PROMPTS.md` 原本預留的「之後：小小主廚（營業累計 5 次）」先不做，由「小老闆開張」「生意興隆」取代（家長要再加可以再說）。
- 門檻依 `COIN_ECONOMY_PLAN.md` 估：開餐廳一天約賺 30～75 元，300 元大約營業 5～10 次。全能小職人：目前開放的職業有 9 種規劃、已能做的超過 5 種，5 種不會卡住。

## 二、程式備註（給工作對話）
- 只在 `earthOn` 時加入（比照 `flightCadet`）；小小職人、我的餐廳本來就要五島全通或第 100 格開幕後才有。
- 需要的新紀錄（放 `p.stats`，`migrate()` 補預設）：
  - `jobKinds`：做過的職業代號 `{ market: true, … }`（小小職人每次發薪時記）；
  - `restoSold`：賣出過的料理 `{ bbq: true, … }`（`bizSettle` 結算時，`sold[d] > 0` 就記）；
  - `restoProfit`：營業 `profit` 累計；
  - `restoOpen`、`restoFull` 可以直接在結算時判斷，不用另存。
- **舊存檔補算**（`migrate()` 或成就檢查時）：
  - 美食之旅：尋寶書 4 頁的劇情旗標都完成（或已經做完第 97 格之後的劇情）就算；
  - 叫醒小齒：`p.earth.wakeBest` 有值，或金島頁已經走過第 10 格就算；
  - 第一天上工：有任何打工發薪紀錄（`_logItem` 原因是打工薪水）就算；職業種類從紀錄能補就補，補不到就從現在開始記；
  - 小老闆開張：`p.bizLast` 有值就算；其他（客滿、米其林、生意興隆）從現在開始記，不補算。
- 分類照既有規則：冒險＝綠框、收集＝紫框（成就頁顏色跟著 `cat`）。
- 徽章圖：`app.js` 的 `BADGE_IMG` 加 `images/badges/badge_<代碼>.webp`；土島圖不放 `SHELL`（比照土島原本 12 張）。圖還沒到時用程式畫的徽章暫代（`badgeHtml` 本來就會用 `icon`）。
- 升 `CACHE` 和 `APP_VERSION`；單元測試：每個條件達成前後、舊存檔補算、`earthOn` 關閉時不出現。

## 三、徽章美術提示詞

**共同規格**（和土島原本 12 張一樣）：正方形 1024×1024，**純白背景**（沒有透明格子、沒有光暈、沒有地面陰影），圓形徽章、**粗粗的立體外框圈**，徽章本身**沒有文字**；霧面黏土質感 3D，和現有成就徽章同一種風格。
- **綠框 2 張**（美食之旅、叫醒小齒）：比照 `badge_earthClear1`、`badge_marsMeet`，中間底色用土島的沙黃、陶土橘、綠洲綠。
- **紫框 6 張**：紫色外框、深紫色底，點綴小星星，比照 `badge_marketEasy`、`badge_restoEasy`。

**建議做法**：每張都先貼共用開頭，再貼那張的描述；可以上傳一張土島原本的徽章（例如 `images/badges/badge_restoEasy.webp`）當風格參考。

**共用開頭（綠框）**
```text
A round achievement badge for a children's mobile game, matte clay-like 3D style, soft studio lighting, cute and chunky, a thick raised green rim around the badge, no text, no letters, no numbers anywhere, plain white background, no shadow on the ground, square 1024x1024, the badge fills about 90% of the frame.
```

**共用開頭（紫框）**
```text
A round achievement badge for a children's mobile game, matte clay-like 3D style, soft studio lighting, cute and chunky, a thick raised purple rim around the badge, deep purple background inside the badge with a few tiny golden stars, no text, no letters, no numbers anywhere, plain white background outside the badge, no shadow on the ground, square 1024x1024, the badge fills about 90% of the frame.
```

| 檔名 | 成就 | 框 | 中文 | English（接在共用開頭後面） |
|---|---|---|---|---|
| badge_foodTrip | 📖 美食之旅 | 綠 | 中間沙黃色底，**尋寶書**（棕色皮革封面、封面貼著一張藏寶圖、紅色書籤帶，和參考圖同一本）微微打開；書的上方飄著四島找到的食材：一塊黑色火山岩板、一隻粉紅色小章魚、一小堆榛果、一個綁金色齒輪吊牌的紅茶包和一小袋黃金珍珠，各自帶一點火紅、海藍、森林綠、金黃的小光暈。參考圖：`art_inbox/earth/badges2/ref/ref_foodTrip.jpg`（第 1 張是外框風格） | Inside: a sandy-yellow background with the treasure book from the reference (brown leather cover with a treasure map patch and a red ribbon bookmark) slightly open; above the book float the ingredients found on four islands: a flat black volcanic stone slab, a small pink octopus, a little pile of hazelnuts, a tea bag with a golden gear tag and a small pouch of golden pearls, each with a small glow in fiery red, ocean blue, forest green and gold. Keep everything small and simple so it reads well as a badge. |
| badge_wakeGear | ⏰ 叫醒小齒 | 綠 | 中間淡金黃色底（早晨的感覺），一個圓圓的紅色鬧鐘在跳（旁邊有小小的震動線），鬧鐘旁邊一頂軟軟的藍色睡帽和一個小書包，窗外一顆剛升起的太陽 | Inside: a soft golden morning background with a round red alarm clock bouncing (small wiggle lines beside it), next to it a floppy blue nightcap and a small school backpack, a rising sun peeking in the background |
| badge_proFirst | 🧑‍🍳 第一天上工 | 紫 | 一張圓角的工作名牌（掛繩是綠色），名牌上只有一個小小的笑臉圖案（沒有字），旁邊一枚閃亮的金色島嶼幣，幣上是一棵小椰子樹圖案 | A rounded staff name badge on a green lanyard, the badge shows only a small smiley face (no text), beside it a shiny golden island coin stamped with a tiny palm tree |
| badge_proAll | 🎒 全能小職人 | 紫 | 五樣小工具圍成一圈：紅色購物籃、釣魚竿、火車方向盤、黃色小飛機、平底鍋，中間一顆亮亮的金色星星 | Five little work tools arranged in a circle: a red shopping basket, a fishing rod, a train steering wheel, a small yellow plane and a frying pan, with a bright golden star in the middle |
| badge_restoOpen | 🍽️ 小老闆開張 | 紫 | 一間小小的綠洲餐廳門口（陶土牆、綠色遮陽篷），門上掛著一塊翻過來的木牌（牌上只有一顆愛心圖案，沒有字），門口兩旁有小盆栽和開幕彩帶 | The front door of a tiny oasis restaurant (terracotta wall, green striped awning), a small wooden sign hanging on the door showing only a heart symbol (no text), little potted plants and opening ribbons on both sides |
| badge_restoFull | 🎉 客滿啦！ | 紫 | 一張圓餐桌，桌子周圍擠滿 5 張開心的小圓臉（不同顏色的可愛小動物客人），桌上放滿冒熱氣的盤子，上方飄著彩色紙花 | A round dining table crowded with five happy little round faces around it (cute animal guests in different colors), the table full of steaming plates, colorful confetti floating above |
| badge_michelin | ⭐ 米其林餐廳 | 紫 | 一個大大的金色托盤上排著五樣料理：石板烤肉、榛果蛋糕、章魚燒、黃金珍珠奶茶、蔬菜湯，托盤上方三顆閃亮的金色星星排成一排，**再加一頂白色廚師帽**，整體比其他徽章華麗一點 | A big golden tray holding five dishes: sizzling stone-plate grilled meat, a hazelnut cake, takoyaki balls, a golden bubble milk tea and a bowl of vegetable soup, three shiny golden stars in a row above the tray, **plus a white chef hat**, a bit fancier than the other badges |
| badge_restoRich | 💰 生意興隆 | 紫 | 一台可愛的復古收銀機，抽屜打開，旁邊堆著一疊一疊閃亮的金色島嶼幣，上面還有幾枚金幣在空中跳 | A cute retro cash register with its drawer open, stacks of shiny golden island coins beside it, a few coins bouncing in the air above |

**生成後檢查**：徽章上不能有任何文字或數字（招牌、名牌都只用圖案）；外框顏色對；背景純白、沒有影子。

### 交件清單（8 張）
| 檔名 | 成就 | 框 |
|---|---|---|
| badge_foodTrip | 美食之旅 | 綠 |
| badge_wakeGear | 叫醒小齒 | 綠 |
| badge_proFirst | 第一天上工 | 紫 |
| badge_proAll | 全能小職人 | 紫 |
| badge_restoOpen | 小老闆開張 | 紫 |
| badge_restoFull | 客滿啦！ | 紫 |
| badge_michelin | 米其林餐廳 | 紫 |
| badge_restoRich | 生意興隆 | 紫 |

> **收件進度（2026-12-24）**：**8 張全部收齊、審查通過**。原圖存 `art_inbox/earth/badges2/badge_<代碼>.jpg`（1024×1024、純白背景）。已照既有徽章規格處理：只去除和外框相連的白底、裁白邊、徽章佔畫面約 95%、縮成 256×256 → `images/badges/badge_<代碼>.webp`（每張 17～21 KB）。**還沒接進 `BADGE_IMG`**，由工作對話做程式時加；土島圖不放 `SHELL`。
> - 美食之旅：尋寶書＋火山岩板、章魚、榛果、紅茶包、黃金珍珠都有。
> - 客滿啦：桌上的菜是一般菜色（不是餐廳那 5 道），縮小後看不出差別，保留。
> - 米其林餐廳：外框上多了幾顆小星星，比其他張華麗一點，符合「比較華麗」的要求。


## 四、實作（版本 2026.12.24-534）
- 成就定義在 `js/game.js` 的 `NEW_EARTH_ACH`，只在 `earthOn` 時加入（土島目前 `EARTH_OPEN = false`，家長試玩或正式開放後才看得到）。
- 新紀錄 `p.stats.jobKinds`（`payJob` 發薪時記職業代號，就是 `JOB.PLACES` 的 key）、`p.stats.restoSold`（`bizSettle` 時 `sold[d] > 0` 就記）、`p.stats.restoProfit`（`bizSettle` 加上 `profit`）。`migrate()` 補預設，`store.js` 清理保留。
- 判斷條件：
  - 美食之旅：`story.trip1～trip4` 都有，或看過正式開幕（`story.opening`／`allClear`）。
  - 叫醒小齒：`p.earth.wakeBest` 有值，或 `story.trip4`（金島頁要先叫醒小齒才走得完）。
  - 第一天上工：`jobKinds` 至少 1 種；全能小職人：5 種（舊存檔從 `jobCount` 補算）。
  - 小老闆開張：`p.bizLast` 有值或今天營業結算過。
  - 客滿啦：今天的營業結算 `buyers` ≥ 5（結算後回到畫面就檢查）。
  - 米其林餐廳：`restoSold` 有 `BIZ.ORDER` 的 5 樣；生意興隆：`restoProfit` ≥ 300。後面三個從這版開始記、不補算。
- 徽章圖 `images/badges/badge_<代碼>.webp` 加進 `BADGE_IMG`，不放 `SHELL`。
- 單元測試「土島新玩法成就 8 個（2026-12-24）」。
