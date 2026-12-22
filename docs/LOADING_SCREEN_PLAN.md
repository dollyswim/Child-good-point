# 載入畫面「準備中…」與 App 開啟畫面規劃

> 家長 2026-12-22 決定｜狀態：**插圖 12-22 審查通過（`images/loading.webp`）；程式 12-22 已做好（版本 2026.12.22-528）**｜相關：`docs/VIDEO_PLAN.md`（影片預取與備案）

## 1. 為什麼要做
- 全部圖片約 35 MB（土島就占 16 MB），影片約 4.5 MB。木島以後的圖都不放 `SHELL`，第一次用到才下載。
- 現在劇情開始前會先下載前幾張圖（`preloadImages(list, ms)`），最多等 4～5 秒就開演，**畫面上沒有任何提示**：網路慢時孩子會以為當掉，或劇情開演後圖才慢慢出現。

## 2. 家長決定（12-22）
- **等太久才顯示**：先在背景下載；**超過約 0.5 秒**還沒好，才跳出「準備中」畫面。網路快的人完全看不到，不會變慢。
- **專用美術插圖＋程式畫的載入條**（插圖提示詞在第 5 節）。
- **插圖以「集點」為主題**：機器貓把星星放進大玻璃罐（App 的流程是做好事加分 → 點數換成能量星星 → 去冒險）。
- **App 開啟和遊戲裡的「準備中」共用同一張插圖**（App 開啟畫面見第 7 節）。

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
- **載入條＝5 顆星星**：照「已下載完幾個檔案 ÷ 全部檔案」一顆一顆亮起來（灰 → 金色），影片一支算 3 個檔案的份量。不顯示百分比數字，跟插圖的「存星星」呼應。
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
The robot cat stands on tiptoe next to a big round glass jar with a cork lid tied with a red ribbon, happily dropping one glowing golden star into the jar with both paws. The jar is almost full of shiny golden stars of different sizes that glow softly from inside. A few small golden stars float in the air around the robot cat, flying toward the jar. Happy, proud "saving up my stars" mood. The robot cat and the jar are about the same height. The whole scene fits inside the frame with generous white space around it. Square 1024x1024.
```

**中文意思**：可愛的 Q 版 3D 黏土風插圖，純白背景、不要文字。機器貓（照參考圖）踮著腳站在一個大圓玻璃罐旁邊，雙手開心地把一顆發光的金色星星放進罐子裡。罐子用軟木塞蓋著、綁紅色緞帶，裡面快裝滿大大小小、微微發光的金色星星。機器貓身邊有幾顆小星星往罐子飛過去，感覺是「我又存了一顆星星」的開心和得意。機器貓和罐子差不多高，整個畫面都在框內，四周多留白。

> 12-22 家長改成集點主題，取代原本「機器貓拉五島紀念品推車」的版本。

- **12-22 交件審查通過**：原檔 `art_inbox/loading/loading_v1.jpg`（2048×2048）。機器貓長相和 `mascot.webp` 一致，星星罐、紅緞帶、軟木塞都有，沒有文字，純白背景。軟木塞是打開、用緞帶掛著飄在旁邊，表示正要放星星進去，保留。
  - 已裁掉多餘白邊、縮成 512×512 → `images/loading.webp`（32 KB，白底，放白卡片 contain 顯示，不去背）。**還沒加進 `SHELL`**，由工作對話接程式時加。

## 6. 程式備註（給工作對話）
- **12-22 已做（版本 528）**：
  - 新檔 `js/loading.js`：`CGPLoad.wait(list, { child, island, maxMs, videos })`；`app.js` 的 `loadWait`（也放在各島的 `A.loadWait`）。圖片用 `Image()`、`js/vendor` 程式庫用 `fetch`、影片用 `CGPVideo.fetchOne`（一支算 3 個檔案）。
  - 用到的地方：做菜／料理教室／珍珠奶茶／超市／餐廳（打工、主線、我的餐廳、開店）、土島開場降落、四島之旅第 5 天、第 100 格開幕（加 `fn_open`）、火島發射（加 `rocket`）、專機飛行（加 `flight`）、木島結局溜滑梯、木島 → 金島樹洞、水島場景切換與開場、跨島路線、蓋樹屋（Matter.js）、火山隧道（Three.js）、第一次進一座島或換區的大地圖背景（不擋程式，只蓋住畫面）。
  - 自動測試：`window.__cgpSlowLoad`＝毫秒（每個檔案假裝慢慢下載好，全部大約花這麼久）；`window.__cgpNoLoadScreen` 照樣等下載但不顯示畫面。
- 新的共用函式，例如 `A.loadWait(list, { child, island, maxMs })`：回傳 Promise，下載完成或 10 秒到就 resolve。圖片用 `Image()`，影片用 `CGPVideo` 的預取（先查圖片快取 `cgp-img-v1`）。
- 插圖已到：`images/loading.webp`。
- 自動測試：本機伺服器很快，平常不會出現載入畫面；加一個測試用開關（例如 `window.__cgpSlowLoad` 讓下載假裝變慢），驗證 0.5 秒後出現、完成後消失、10 秒上限。
- 新檔加入 `SHELL`，升 `CACHE` 和 `APP_VERSION`。

## 7. App 開啟畫面（家長 12-22）
- **現況**：
  - 從主畫面圖示開：Android 會先顯示系統啟動畫面（`manifest.webmanifest` 的米色底 `#fff8ef`＋圖示＋「親子集點」），本來就有；
  - 之後每次開：程式已在快取，通常不到 1 秒；
  - **第一次開或剛更新版本**：要先下載約 2.5 MB 的程式（`index.html` 裡 40 個 `<script>`），在那之前 `#app` 是空的，只看到米色空白，網路慢時會空白好幾秒。
- **做法**：在 `index.html` 的 `<div id="app">` 裡**直接寫開啟畫面**（HTML＋少量內嵌 CSS，不用等任何 JS）：
  - 中間白卡片放載入插圖 `images/loading.webp`，下面寫「親子集點冒險」，再下面 5 顆星星；
  - 還不知道進度，所以 5 顆星星**輪流亮起來循環**（減少動態效果時改成靜止的 5 顆淡金色星星）；
  - 程式第一次畫首頁（`render()`）時會蓋掉 `#app` 的內容，開啟畫面自然消失，不用另外寫關閉；
  - 至少顯示 0.5 秒再換首頁，避免一閃（有快取時一閃就過也可以接受，實作時二選一，家長看了再定）。
  - **12-22 實作選「一閃就過」**：程式下載好就畫首頁，不另外多等（有快取的人不會變慢）；家長看了想改再加。
- 插圖檔案放進 `SHELL`；`index.html` 改了要升 `CACHE` 和 `APP_VERSION`。
- **上架 Google Play 時**：PWABuilder 包裝時另外設定啟動畫面底色與圖示（寫在上架教學，不在這批）。
