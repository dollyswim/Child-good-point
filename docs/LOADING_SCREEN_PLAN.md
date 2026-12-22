# 載入畫面「準備中…」規劃

> 家長 2026-12-22 決定｜狀態：**規劃完成，美術待交件，程式還沒做**｜相關：`docs/VIDEO_PLAN.md`（影片預取與備案）

## 1. 為什麼要做
- 全部圖片約 35 MB（土島就占 16 MB），影片約 4.5 MB。木島以後的圖都不放 `SHELL`，第一次用到才下載。
- 現在劇情開始前會先下載前幾張圖（`preloadImages(list, ms)`），最多等 4～5 秒就開演，**畫面上沒有任何提示**：網路慢時孩子會以為當掉，或劇情開演後圖才慢慢出現。

## 2. 家長決定（12-22）
- **等太久才顯示**：先在背景下載；**超過約 0.5 秒**還沒好，才跳出「準備中」畫面。網路快的人完全看不到，不會變慢。
- **專用美術插圖＋程式畫的載入條**（插圖提示詞在第 5 節）。

## 3. 哪些地方要用
原則：**會「等下載完才開始」的地方**都改用載入畫面；背景偷偷預先下載的地方不用。

| 地方 | 等什麼 |
|---|---|
| 第一次進一座島的地圖 | 那座島的大地圖背景 |
| 長劇情開演前（例如火島第 100 格發射、土島第 97 格四島之旅、第 100 格開幕、土島前進基地） | 開頭幾鏡的劇情圖；**有影片的段落把影片也算進去**，例如第 100 格等 `fn_open`，火島發射等 `rocket` |
| 圖多的小遊戲（料理教室、做菜、超市、餐廳、爬樹洞等） | 遊戲背景和道具圖 |
| 要下載程式庫的小遊戲（蓋樹屋的物理引擎、火山隧道的 3D） | 程式庫 |

- 實作時把程式裡**被 `await` 的 `preloadImages`** 改成新的載入函式；沒有 `await`、只是背景預先下載的呼叫不用改。
- 影片：原本的「1.5 秒內不能播就改演圖片」保留。載入畫面先把影片下載好，網路慢時孩子會先看到「準備中」，而不是直接看到備案圖。

## 4. 畫面與行為
- **畫面**：全螢幕柔和底色（照所在的島換顏色）、中間白色圓角卡片放插圖（contain、不裁切）、下面一條圓角載入條、一句話：「`{child.name}`，冒險馬上開始！」（沒有孩子時寫「冒險馬上開始！」）。台詞用孩子的名字，不寫「冒險者」。
- **載入條**：照「已下載完幾個檔案 ÷ 全部檔案」前進；影片一支算 3 個檔案的份量。不顯示百分比數字，孩子看條子就好。
- **時間**：
  - 0.5 秒內都下載好：不出現；
  - 出現後**至少顯示 0.8 秒**，避免一閃就不見；
  - 下載完成：載入條走到底，淡出 0.3 秒；
  - **最多等 10 秒**：還沒好就顯示「網路有點慢，先開始囉！」1 秒後開演，剩下的圖照原本的方式慢慢出現，影片照原本的備案。
- **離線或下載失敗**：失敗的檔案也算「完成」，不要卡住。
- **減少動態效果**（`prefers-reduced-motion`）：插圖不晃動，載入條照樣前進。
- 插圖本身要**放進 `SHELL`**（載入畫面一定要馬上顯示），檔案壓小（webp，約 80 KB 以內）。

## 5. 美術：載入插圖（1 張）
- 規格：正方形 1024×1024、純白背景、不要文字。上傳 `images/mascot.webp`（機器貓）當角色參考。
- 交件後放 `art_inbox/loading/`，審查通過再轉成 `images/loading.webp`（新檔名）。

**英文提示詞**

```text
Cute chibi 3D game illustration for a children's mobile game loading screen, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm pastel colors with gold accents, clean silhouette readable at small size, centered, no text, no letters, no numbers, plain white background.
The mascot (use the reference image): a small chubby robot cat with a creamy white glossy body, pointed cat ears with blue glowing inner ears and small golden ear pods, a big glossy black face screen showing two glowing cyan-blue happy eyes and little pink cheeks, a glowing golden orb antenna on top of its head, a round glowing cyan light on its chest, navy blue hands and feet, and a golden-brown backpack with a spiral pattern.
The robot cat happily pulls a small wooden wagon by a rope, walking toward the viewer at a slight 3/4 angle, waving with its free paw. The wagon is piled high with little souvenirs from five islands: a shiny golden gear, a green leaf with an acorn, a pastel seashell, a small cream-and-red toy rocket, a little potted cactus, and a rolled-up treasure map. A few tiny sparkles and two small stars float around. Cheerful "getting everything ready for the adventure" mood. The whole scene fits inside the frame with generous white space around it. Square 1024x1024.
```

**中文意思**：可愛的 Q 版 3D 黏土風插圖，純白背景、不要文字。機器貓（照參考圖）用繩子開心地拉著一台小木頭推車，朝鏡頭走來，另一隻手揮手。推車上堆滿五座島的小紀念品：金色齒輪（金島）、綠葉和橡實（木島）、粉彩貝殼（水島）、白紅色玩具火箭（火島）、小盆仙人掌（土島），還有一捲藏寶圖。旁邊有幾個小亮光和兩顆小星星，感覺是「正在幫你把冒險準備好」。整個畫面都在框內，四周多留白。

## 6. 程式備註（給工作對話）
- 新的共用函式，例如 `A.loadWait(list, { child, island, maxMs })`：回傳 Promise，下載完成或 10 秒到就 resolve。圖片用 `Image()`，影片用 `CGPVideo` 的預取（先查圖片快取 `cgp-img-v1`）。
- **美術還沒到之前先用 `images/mascot.webp` 當暫代圖**，程式可以先做；插圖到了只換圖片路徑。
- 自動測試：本機伺服器很快，平常不會出現載入畫面；加一個測試用開關（例如 `window.__cgpSlowLoad` 讓下載假裝變慢），驗證 0.5 秒後出現、完成後消失、10 秒上限。
- 新檔加入 `SHELL`，升 `CACHE` 和 `APP_VERSION`。
