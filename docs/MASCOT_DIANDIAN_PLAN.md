# 機器貓「點點」出場規劃

> 家長 2026-12-22 決定｜狀態：**規劃完成；3 張新動作美術 12-23 審查通過（`images/mascot/diandian_*.webp`）；程式 12-23 已做好（版本 2026.12.23-529）**｜相關：`docs/LOADING_SCREEN_PLAN.md`（存星星插圖 `images/loading.webp`）

## 0. 角色設定
- **名字：點點**（「集點」的點；家長 12-22 從 5 個候選選定）。程式和舊文件裡叫「機器人吉祥物」（`images/mascot.webp`、`ART.MASCOT`），指的是同一隻。
- **身分**：住在右上角的**漂浮城堡**（設定按鈕），是「集點冒險」的管理員。冒險大廳五島插圖裡站在各島導遊旁邊的就是點點，所以它也是陪孩子去每座島的夥伴，但**島上的劇情還是由各島導遊負責**，點點不搶戲。
- **說話對象**：
  - 對孩子說話時用孩子的名字（`child.name`），不寫「冒險者」；
  - 在設定頁對家長說話，不叫名字，用「爸爸媽媽」或直接說明。
- 對話框的名字欄寫「點點」，頭像用對應動作的圖。

## 1. 出場的 4 個地方（家長 12-22 選定：原清單第 3、4、7、9 項）

### A. 家長的導遊（設定頁，漂浮城堡）＝原第 3 項
- 設定頁每個分頁**第一次打開**時，上方出現點點（解說動作）和 1～2 句說明；按「知道了」收起，之後不再自動出現。
- 每個分頁標題旁放一個小小的點點頭像按鈕「?」，按了可以再看一次說明。
- 原本新增第一個孩子後的「下一步：設定加分扣分」提示（`rulesGuide()`）也改由點點說。
- 各分頁台詞（草稿，家長可改；實作前工作對話照實際功能再核對一次）：

| 分頁 | 點點說 |
|---|---|
| 孩子 | 在這裡新增或修改孩子。每個孩子有自己的點數、星星和冒險進度喔！ |
| 加分 | 這些是可以加分的好行為，可以自己新增、改分數。勾「📋 每日任務」的會出現在孩子頁的今日任務。 |
| 扣分 | 扣分項目放需要提醒的行為。扣分不用太重，重點是讓孩子知道怎麼做會更好。 |
| 挑戰 | 每週挑戰是一週內要達成的目標，例如這週自己整理書包 5 次，完成可以領獎章。 |
| 獎勵 | 孩子用點數或能量星星兌換的真實獎勵，例如多看一集卡通、週末去公園。 |
| 點數尺度 | 依照你們家一天大概會得幾分來選，換星星和獎勵的換算會跟著調整。不確定就先用預設。 |
| 冒險上限 | 每天的冒險次數和道具上限，還有劇情動畫開關。建議維持預設，冒險才不會玩太久。 |
| 神諭祝福 | 想額外鼓勵孩子時，可以送寶箱、幸運星或「再來 3 次」，還能寫一句鼓勵的話；不會用到孩子的點數和星星。 |
| 備份 | 資料只存在這支手機裡。記得定期備份，換手機時才能搬過去喔！ |

### B. 寶物商店的店長＝原第 4 項
- **冒險寶物商店**（用生活點數換冒險寶物，`treasure-panel`）和**地圖左下角的商店**（用能量星星買骰子等）上方，都由點點（店長動作）招呼。
- 台詞：
  - 進店：「歡迎光臨！`{child.name}`，今天想換什麼寶物？」
  - 換到東西：「成交！○○已經放進背包了！」
  - 本週件數換完：「這週的寶物都換完囉，下週再來看看吧！」
  - 點數或星星不夠：「還差一點點，再加油存一下！」
- 只是招呼和說明，**價格、每週件數、持有上限都不改**。

### C. 集點畫面：點數換成能量星星＝原第 7 項
- 在「進入今日冒險」視窗按下出發、結算完成後，播一段約 2 秒的小動畫（點一下可以略過）：
  - 用存星星插圖 `images/loading.webp`，星星一顆一顆飛進罐子，數字跟著跳「⭐ +N」；
  - 點點說：「`{child.name}`今天存了 N 顆能量星星，出發冒險吧！」
  - 好幾個孩子一起出發時，一個畫面依序列出每個孩子的名字和顆數，不要一個一個跳視窗。
- 減少動態效果時不飛，直接顯示罐子和顆數。
- 不改點數換星星的規則。

### D. 骰子和前進道具都用完時的提醒＝原第 9 項
- **條件**：今天的骰子次數用完，**而且**前進道具也不能再用（今天的前進次數用完，或背包裡沒有能前進的道具）。只有骰子用完、還能用道具時**不出現**，照原本的文字提示。
- 地圖上跳出點點（晚安動作）：「`{child.name}`，今天的骰子和前進道具都用完囉！明天再來冒險吧，晚安～」
  - 如果今天的小遊戲還沒玩、或背包裡有寶箱沒開，多說一句提醒，例如「小遊戲還可以玩一次喔！」；
  - 每天只自動跳一次（按「好」收起）；收起後，地圖下方原本的提示文字旁放一個點點小頭像。
- 劇情暫停（今天的劇情冒險完成）、第 100 格只搭專機、第 97 格尋寶書等**原本就有專門提示的狀況不跳**，以免兩個人同時說話。
- 不改每天 3 次骰子、道具次數等規則。

## 2. 美術：3 張新動作
- 規格：正方形 1024×1024、純白背景、不要任何文字或字母、單一角色置中、四周多留白。**上傳 `images/mascot.webp` 當角色參考**，長相要一模一樣。
- 交件放 `art_inbox/mascot/`，審查通過再轉成 `images/mascot/diandian_<動作>.webp`（約 400×400，白底放白卡片，不去背）。
- 存星星用已經有的 `images/loading.webp`，不用另外畫。
- **12-23 交件審查通過**：原檔 `art_inbox/mascot/diandian_{shop,guide,sleep}_v1.jpg`（2000×2000）。
  - 家長刪掉背包（3 張都沒有背包，刻意的，保留）。其他長相和 `mascot.webp` 一致：白身體、藍色發光耳朵、金色耳機、黑色臉螢幕、青藍眼睛、粉紅臉頰、金色天線球、胸口青色燈、深藍手腳。
  - 店長：條紋圍裙（奶油＋藍綠）、木托盤上有骰子、小金寶箱、小白翅膀，一手揮手。
  - 導遊：木畫架上的白板完全空白，拿指示棒、另一手舉起來說明。
  - 晚安：藍色睡帽（帽尖星星）、抱枕頭打哈欠、睏睏的眼睛，旁邊是月亮和小星星，沒有 Z 或任何字。天線球沒有變暗，不影響。
  - 都沒有文字、純白背景。已裁掉多餘白邊、置中成正方形，縮成 400×400 → `images/mascot/diandian_shop.webp`（13 KB）、`diandian_guide.webp`（17 KB）、`diandian_sleep.webp`（14 KB），白底放白卡片 contain，不去背。**還沒加進 `SHELL`**，接程式時再加。

**共用開頭（3 張都先貼這段）**

```text
Cute chibi 3D game character illustration, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm pastel colors with gold accents, clean silhouette readable at small size, single character centered, generous white space around, no text, no letters, no numbers, plain white background, square 1024x1024.
The character (use the reference image, keep it exactly the same): a small chubby robot cat with a creamy white glossy body, pointed cat ears with blue glowing inner ears and small golden ear pods, a big glossy black face screen showing two glowing cyan-blue eyes and little pink cheeks, a glowing golden orb antenna on top of its head, a round glowing cyan light on its chest, navy blue hands and feet, and a golden-brown backpack with a spiral pattern.
```

**① 店長 `diandian_shop`**

```text
The robot cat is a friendly shopkeeper: it wears a small cream-and-teal striped shop apron, holds a little wooden tray in one paw with a white game die, a tiny golden treasure chest and a pair of small white wings on it, and waves hello with the other paw. Happy welcoming smile, eyes curved with joy.
```
中文：機器貓當店長，穿奶油色和藍綠色條紋的小圍裙，一手端著小木托盤（上面有白色骰子、小金寶箱、一對小白翅膀），另一手揮手打招呼，開心歡迎的笑臉。

**② 家長導遊 `diandian_guide`**

```text
The robot cat is a cheerful helpful guide: it stands next to a small wooden easel with a blank white board (completely blank, nothing written or drawn on it), pointing at the board with a short wooden pointer stick in one paw, the other paw raised as if explaining something. Friendly, smart, encouraging expression.
```
中文：機器貓當解說員，站在小木畫架旁邊，畫架上是**完全空白**的白板，一手拿短木指示棒指著白板，另一手舉起來像在說明，友善又聰明的表情。

**③ 晚安 `diandian_sleep`**

```text
The robot cat is sleepy and saying good night: it wears a soft blue nightcap with a small yellow star on the tip, hugs a fluffy cream pillow with both arms, and gives a big cute yawn. The eyes on its face screen are sleepy curved lines, and its antenna orb glows softly and dimly. A small crescent moon and three tiny stars float near its head (no letters, no "Z" symbols).
```
中文：機器貓想睡覺、說晚安：戴藍色睡帽（帽尖有小黃星星），雙手抱著蓬蓬的奶油色枕頭，打一個可愛的大哈欠；臉螢幕上的眼睛是睏睏的彎線，天線球微微發光；頭旁邊飄著小月亮和 3 顆小星星（不要寫 Zzz 或任何字母）。

## 3. 程式備註（給工作對話）
- **12-23 已做（版本 529）**，程式在 `js/app.js` 的「機器貓點點出場」區塊：
  - 共用 `ddSay(pose, text)`（頭像白卡片＋名字欄「點點」＋台詞）。
  - A：`ddTipPanel`／`ddTipBtn`（設定頁標題右邊點點頭像「?」），看過記在 `flags.ddTips`（`store.setDdTip`）；`rulesGuide()` 加點點一句。
  - B：`ddShopLine`（寶物商店 `treasure-panel`、星星商店 `shop-box`）；剛換到東西 15 秒內說「成交！」，本週換完、點數或星星不夠各有一句。
  - C：`ddJar(rows)`，「進入今日冒險」按出發後播；餐廳日的孩子另外寫換成幾元。
  - D：`ddNightCheck`：地圖提示是「骰子用完了」那句（其他專門提示優先），而且畫面上沒有能前進的按鈕（骰子、溜冰鞋、小白鯨、魔法鞋、飛行翼、傳送門、潛水艇、無人機）才跳；小遊戲沒玩完或有寶箱沒開多說一句。看過記在 `player.ddNight`（`store.markDdNight`），收起後提示文字前面放點點小頭像。
  - 3 張圖放進 `SHELL`。自動測試：`window.__cgpNoDiandian` 關掉點點（E2E 預設關，`diandian: true` 才開）。
- 3 張新圖和 `images/loading.webp` 都很小，在金島就會用到，**放進 `SHELL`**。
- 存檔：設定頁說明看過的分頁記在 `flags`（例如 `flags.ddTips = { bonus: true, … }`，`migrate()` 補 `{}`）；用完提醒每天跳一次，記在當天的暫存狀態即可（例如 `player.ddNight = '日期'`，`migrate()` 補空值）。
- 對話框沿用現有的導遊對話樣式（`we-talk`、`talkPortrait`），名字欄「點點」。
- 自動測試：E2E 要能關掉點點的自動說明（例如 `window.__cgpNoDiandian`），避免擋住既有流程；另外加點點專門測試：設定頁第一次出現、第二次不出現；骰子和道具都用完才跳、只跳一次；進入今日冒險後的存星星動畫可以略過。
- 升 `CACHE` 和 `APP_VERSION`。
