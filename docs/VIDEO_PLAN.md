# AI 短影片規劃（Google Vids，5 支）

> 2026-12-20 家長提出：評估 App 哪些地方適合改用 AI 生成的短影片，並把效能考慮進去。
> 本文件是規劃，**還沒有實作**；程式由工作對話執行。

## 0. 前提與結論

**Google Vids 的條件**
- 2027/1/31 前約 25 支免費。
- 每支 3～15 秒，720p 或 1080p，16:9 或 9:16，24fps。
- 一定有背景，**做不出透明疊加**；想改任何地方都要重新生成。

**結論**
- **只把「一次性的劇情過場」做成影片**，共 5 支，全部是 9:16 全螢幕。
- 常出現的動畫（加點、兌換、擲骰、寶箱、成就劇場）維持現在的 CSS：
  - 它們需要立刻回饋，影片載入會延遲；
  - 它們需要透明背景，影片做不到；
  - 天天看影片會膩，也耗流量。
- Lottie 也不需要：要多引入約 250 KB 的函式庫，現有 161 組 CSS 動畫已經夠用。
- 這 5 個時機**原本都已經有靜態圖劇情**。影片只當作「開場片段」，放完接回原本的劇情。影片失敗時，靜態劇情就是現成的備案。

### 不做成影片的地方

| 位置 | 原因 |
|---|---|
| 加點／扣點、兌換獎勵 | 非常頻繁、要立刻回饋、要透明背景 |
| 擲骰、寶箱、機會、命運格 | 有互動，結果是隨機的 |
| 成就劇場 | 30 多張徽章，每張要一支影片；要疊在畫面上 |
| 冒險大廳五島背景 | 循環影片耗電又耗流量；v3 插圖已經夠豐富 |
| 新手導覽、說明頁、空白狀態 | 要讀文字，AI 影片寫不出可靠的中文字 |
| 習慣畢業證書 | 上面有孩子名字，靜態圖比較清楚 |
| 小遊戲 | 全部是互動玩法 |
| 木島 → 水島、水島 → 火島 | 適合，但名額不夠，**列為第二批** |

## 1. 五支影片總表（依優先順序）

| # | 代號 | 內容 | 秒數 | 播放時機 | 每人播幾次 |
|---|---|---|---|---|---|
| V1 | `five_clear` | 五島全通慶祝：五島代表到綠洲餐廳慶祝 | 10 | 第 100 格開幕演出**鏡 8，取代謝幕遊行**（家長 12-21） | 1 次 |
| V2 | `welcome` | 第一次開啟歡迎片 | 8 | 這台裝置第一次打開 App、進入設定流程前 | 每台 1 次 |
| V3 | `rocket` | 火箭升空穿雲 | 8 | 火島第 100 格發射，取代 `launch_far` → `rocket_sky` 那幾張，接「火箭會飛到哪裡呢？（待續）」 | 1 次 |
| V4 | `flight` | 金 → 木專機飛行 | 6 | 金島到木島飛行過場 `flightScene`，第 1 張（`images/flight/fly.webp`）之前 | 1 次 |
| V5 | `resto_open` | 綠洲餐廳開幕開場鏡頭 | 6 | 第 100 格開幕第 1 鏡（`finale_front.webp`）之前 | 1 次 |

**額度**：每支平均重做 3～4 次，共約 15～20 次，保留約 5 次備用。
**建議生成順序**：V4 → V3 → V5 → V1 → V2。先做有參考圖、最好控制的，練熟後再做難度高的。V1 有 6 個角色同時入鏡，最難，可能要多重做幾次。

### 各支影片的注意事項

- **V1 五島全通**（家長 12-21 改版）：
  - 整個 App 最大的里程碑，和綠洲餐廳開幕的結尾結合。
  - **不放機器貓和城堡**，改放五島代表人物，再加上萊莫，共 6 位：
    - 金島：小齒爸爸（齒輪叔叔）
    - 木島：森林小精靈
    - 水島：小白鯨（在湖裡，家長 12-21 由漁夫爺爺改）
    - 火島：伊格尼
    - 土島：尼尼
    - 加入：萊莫（水島來的健忘怪，現在在土島超市工作，提著購物籃）
  - 不畫孩子：孩子在 App 裡自選角色，畫出來的一定對不上。
  - 場景用 `finale_lake.webp`：傍晚的湖邊廣場、綠洲餐廳、彩旗燈串。
  - **取代鏡 8 謝幕遊行**：
    - 影片播完，只接陸龜奶奶那句「五座島的朋友都到齊了！來，大家一起拍張照吧！」，接著進入鏡 9，讓孩子排大合照。
    - 原本遊行的 4 組對話（小精靈與小松鼠、漁夫爺爺與小白鯨噴水、洛洛、小齒爸爸）不再演出；小白鯨噴水改在影片裡演。
  - 大合照的角色**不變**：合照照樣有全部角色（`finale.js` 的 `CAST`），影片只演五島代表和萊莫，其他朋友當作一起來了。
  - **原本遊行的程式要保留，當作備案**：影片關閉、失敗、離線、手機設定減少動態效果時，照樣演原本的謝幕遊行。
  - 重玩第 100 格（`opt.skip`）本來就會略過遊行，也不播影片；要看影片可到「冒險回憶」。
  - 招牌一樣要空白（同 V5），最後 1.5 秒鏡頭停住不動。
- **V2 歡迎片**：每台裝置只播一次。新的孩子不用重播，設定頁可以重看。
- **V3 火箭**：
  - 現有的 `engine_whiteout.webp`（引擎白光）是畫面整片變白，影片**不要重現**這種亮度突變。
  - 影片最後火箭要「稍微偏一點」，呼應原本劇情的「航線好像偏了一點點」。
  - 伊格尼不入鏡，避免長相對不上。
- **V4 專機**：照原圖 `images/flight/fly.webp`，阿翔駕駛、機器貓坐後座。
- **V5 餐廳**：
  - 照原圖 `finale_front.webp`：圓頂土屋、草皮屋頂、彩旗燈串、向日葵、綠洲水池。
  - **招牌一定要空白**，最後 1 秒鏡頭要停住不動。「綠洲餐廳」幾個字之後在劇情圖上由程式疊上去，影片本身不疊字。
  - AI 如果一直在招牌上寫怪字，就請它把鏡頭停在門口、招牌在畫面外。

## 2. 效能與播放規格（5 支都一樣）

### 2-1 檔案規格

| 項目 | 規格 |
|---|---|
| 匯出 | Google Vids 匯出 1080p、9:16 |
| 重新壓縮 | 用 ffmpeg 壓成 H.264 MP4 720×1280、24fps、CRF 約 28、`+faststart` |
| 音軌 | **去掉**。音效照樣用 WebAudio 合成；靜音也才能自動播放 |
| 大小上限 | 每支 **2 MB**，目標約 1.2～1.5 MB，5 支合計少於 8 MB |
| Poster 圖 | 取第一格畫面存成 webp（約 60～120 KB），在影片開始前先顯示 |
| 檔名 | `video/<代號>_v1.mp4`、`video/<代號>_v1.webp`（換新影片就升成 `_v2`，同檔名換檔不會立刻生效） |

參考壓縮指令（工作對話使用）：

```bash
ffmpeg -i in.mp4 -an -vf "scale=720:1280,fps=24" -c:v libx264 -profile:v main -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart video/rocket_v1.mp4
```

```bash
ffmpeg -i video/rocket_v1.mp4 -frames:v 1 -q:v 80 video/rocket_v1.webp
```

### 2-2 什麼時候下載

- **不放進 `sw.js` 的 `SHELL`**：安裝時不下載，用到時才下載，存進快取 `cgp-img-v1`，跟圖片同一套處理。
- **提早預取**，在不打擾孩子的時候先在背景下載：

| 影片 | 預取時機 |
|---|---|
| V1、V5 | 土島走到第 95 格以後 |
| V3 | 火島走到第 90 格以後 |
| V4 | 金島走到第 90 格以後 |
| V2 | 無法預取：第一次開啟就要播，只能靠下方「等不到就跳過」 |

- 省流量模式（`navigator.connection.saveData`）下不預取，也不播。

### 2-3 播放方式（iPhone 相容）

- iPhone 的 Safari 播影片要求伺服器「分段傳送」。Service Worker 從快取回傳整個檔案時，Safari 可能會拒播。
- 所以統一做法：
  1. 用 `fetch` 拿到整個 mp4，從快取或網路都可以；
  2. 轉成 blob，用 `URL.createObjectURL` 產生 `blob:` 網址來播放。
- 網頁安全設定（CSP）已經寫了 `media-src 'self' data: blob:`，**不用改**。
- `<video>` 要加的屬性：`muted`、`playsinline`、`autoplay`、`preload="auto"`、`poster="<webp>"`；不加 `controls`、不加 `loop`。

### 2-4 放完釋放記憶體

- 播放結束或按下略過時，依序執行：
  1. `video.pause()`
  2. `video.removeAttribute('src')`
  3. `video.load()`
  4. 把元素從畫面移除
  5. `URL.revokeObjectURL(url)`
- 同一時間只會有一支影片。播放時暫停背景上其他 CSS 動畫，或用全螢幕蓋住它們。

### 2-5 失敗與離線時的備案

- 先顯示 poster 圖。**1.5 秒內**還不能播放（`canplay` 沒觸發），或出錯、離線，就**直接跳過**，進入原本的靜態劇情。不顯示錯誤訊息。
- 以下情況直接不播影片，走原本的靜態劇情：
  - 系統設定「減少動態效果」（`prefers-reduced-motion: reduce`）；
  - 記憶體太小（`navigator.deviceMemory` 小於 2，支援的瀏覽器才判斷）；
  - 省流量模式。
- 設定頁加一個開關「播放劇情動畫」（預設開），存在這台裝置。

### 2-6 略過與重看

- 開始 1 秒後，右上角出現「略過 ▶」按鈕（大字、好按）；點畫面任何地方也可以略過。
- 不管是播完還是略過，都算看過，不重複播放。
- 「重看」入口：放在紀錄頁或成就頁的「🎬 冒險回憶」。只列出這個孩子已經解鎖的影片；重看不影響任何存檔。

### 2-7 存檔

- 新增欄位 `player.videosSeen`，物件，例如 `{ rocket: true }`。在 `migrate()` 補預設值 `{}`。
- V2 歡迎片是每台裝置一次，存在 localStorage `cgp-welcome-video`，不存在孩子的資料裡。
- 舊存檔裡**已經演過**的劇情（例如已經通過火島），不補播影片；只在「重看」裡出現。

### 2-8 E2E 測試

- 測試環境注入 `__cgpNoVideo`（比照 `__cgpNoTheater`），預設略過影片，避免拖慢測試或讓測試不穩定。
- 另寫 1 個專門的測試：
  - 影片檔案不存在時，1.5 秒內會接回原本的靜態劇情；
  - V1 不播時，第 100 格照樣演出原本的謝幕遊行；V1 播完後，直接進入鏡 9 排大合照；
  - 「略過」按鈕可以按。

## 3. 給孩子看的畫面原則（每支都要檢查）

- 不閃光、不頻閃、不快速剪接；亮度不可以突然全白或全黑。
- 鏡頭慢慢移動，不要甩鏡、不要快速旋轉。
- 明亮、飽和、柔和，和遊戲的黏土 3D 畫風一致。
- 不要有文字或字母：AI 寫的字常常是亂碼。
- 不要恐怖或衝突的畫面（火只能是溫和的火焰和蓬鬆白煙，不要爆炸）。
- 生成後由家長或審查對話逐支檢查，再存入 `art_inbox/video/`。

## 4. 角色與場景固定描述（每段提示詞都原文照貼）

> AI 影片很難讓角色每支都長得一樣。
> 如果 Vids 有「以圖片產生影片」或上傳參考圖的選項，請**同時上傳表格裡的原圖**，效果會穩定很多。

| 角色／物件 | 參考原圖 |
|---|---|
| 機器貓 | `images/mascot.webp` |
| 漂浮城堡 | `images/float-castle.webp` |
| 阿翔與專機 | `images/flight/fly.webp` |
| 火箭 | `images/fire/task/rocket_sky.webp` |
| 綠洲餐廳 | `images/earth/finale/finale_front.webp` |
| 五島外觀 | `images/islands/<isl>_v3.webp` |
| 小齒爸爸（齒輪叔叔，V1） | `images/gold/technician2.webp` |
| 森林小精靈（V1） | `images/wood/elf.webp` |
| 小白鯨（V1） | `images/water/npc/beluga.webp` |
| 萊莫（V1） | `images/water/npc/monster_surprised.webp` |
| 伊格尼（V1） | `images/fire/npc/igni_calm2.webp` |
| 尼尼（V1） | `images/earth/npc/nini_happy.webp` |
| 湖邊廣場（V1） | `images/earth/finale/finale_lake.webp` |

```text
ROBO-CAT: a small chubby robot cat mascot with a creamy white glossy body, pointed cat ears with blue glowing inner ears and small golden ear pods, a big glossy black face screen showing two glowing cyan-blue happy eyes and little pink cheeks, a glowing golden orb antenna on top of its head, a round glowing cyan light on its chest, navy blue hands and feet, and a golden-brown backpack with a spiral pattern.

CASTLE: a small fairy-tale floating castle with cream stone towers, red cone roofs topped with yellow flags and a wooden arched door, standing on a floating rocky island covered in green grass with hanging vines.

AXIANG: a cute chibi young pilot boy with a brown leather aviator cap with goggles pushed up, a blue flight jacket and a white scarf.

PLANE: a cute rounded blue-and-white small airplane with gold trim and a golden propeller.

GEARDAD (Gold Island): a friendly young man with messy brown hair and clear work goggles pushed up on his head, a cream long-sleeve shirt under navy denim overalls with little golden gear patches, a tan tool belt, brown work boots, holding a silver wrench.

ELF (Wood Island): a tiny forest fairy child with a big brown acorn-cap hat, brown hair, rosy cheeks, a green leaf dress with a vine belt, translucent glowing wings, holding a small twig wand with a bud on top.

BELUGA (Water Island): a small, round, chubby baby beluga whale with soft white-and-pale-blue skin, a big rounded forehead, shiny black eyes, rosy pink cheeks and a gentle smile; it swims in the water.

LEMO: a tall, round, friendly purple-blue monster with two small cream-colored horns, a cream-and-orange knitted beanie, big shiny eyes, a light lavender round belly, and mismatched socks (one striped, one polka-dot); about one and a half times taller than the others; a little clumsy and sweet.

IGNI (Fire Island): a young inventor boy with spiky flame-shaped orange-red hair, brass goggles on his forehead, a white t-shirt under navy overalls, orange work gloves, a brown tool belt with a wrench and screwdriver, brown boots.

NINI (Earth Island): a small fennec fox with huge pink-lined ears, warm orange-tan fur, brown aviator goggles on its head, a teal scarf, a sand-colored jumpsuit and a big fluffy tail; very energetic and jumpy.

ROCKET: a cute rounded cream-colored cartoon rocket with a red nose cone, red fins and one round glowing orange porthole.

STYLE: bright, saturated, soft clay-like 3D animation, warm gentle daylight, children's picture-book mood. Slow smooth camera movement. No flashing lights, no strobing, no sudden brightness changes, no rapid cuts, no text, no letters, no words.
```

## 5. 提示詞

使用方式：把第 4 節對應角色的描述，貼進方括號 `[ ]` 的位置。

### V1 五島全通慶祝：五島代表到綠洲餐廳（9:16，10 秒，家長 12-21 改版）

```text
Vertical 9:16, 10 seconds, 24fps.
[GEARDAD] [ELF] [BELUGA] [IGNI] [NINI] [LEMO] [STYLE]
Scene: a desert oasis lakeside plaza at a warm golden sunset, pastel pink and orange sky. On the left is a cozy round clay restaurant with a green grassy dome roof dotted with little flowers, round wooden windows and an arched wooden door; warm string lights glow softly along the roof and colorful bunting flags stretch to the palm trees. Sunflower pots, vegetable crates and colorful balloons by the door. On the right is a calm blue oasis lake with cattails and rounded red rocks. The wooden sign board above the door is completely blank and plain, with nothing written on it.
Action:
0-2s: NINI stands in the middle of the plaza, bouncing happily and waving toward the edges of the frame, welcoming friends; LEMO stands beside NINI holding a woven shopping basket full of fruit and vegetables, waving shyly.
2-5s: ELF flutters in gently from the left, leaving a few soft green leaf sparkles; BELUGA pops its head up out of the lake on the right and blows a small, soft, sparkling water spout, smiling.
5-8s: GEARDAD walks in from the left, waving his wrench cheerfully; IGNI steps out of the restaurant door, smiling and waving.
8-10s: NINI, LEMO, ELF, GEARDAD and IGNI stand together side by side in front of the glowing restaurant, with BELUGA floating at the lake edge right next to them, all waving at the camera with big smiles, while a few soft pastel paper petals drift down. Hold this final frame steady.
Camera: a slow, smooth wide shot that gently pushes in toward the group, then stays still for the last 1.5 seconds.
Mood: warm, joyful, a heartfelt reunion of good friends celebrating the end of a big adventure. No fireworks flashes.
```

> 生成小提醒：
> - 一支影片裡有 6 個角色，AI 最容易把長相畫錯。請同時上傳 6 張角色原圖和 `finale_lake.webp`（如果 Vids 可以上傳）。
> - 如果角色一直畫錯，可以降低難度：改成「大家已經在餐廳前，一起轉身向鏡頭揮手」，不演一位一位到場；或把秒數加到 12 秒，讓動作慢一點。
> - 小白鯨只能在湖裡，不能上岸；噴水要小而溫和，不要整片水花。
> - 不要讓角色的嘴巴像在說話；影片沒有聲音，看起來會很怪。

### V2 第一次開啟歡迎片（9:16，8 秒）

```text
Vertical 9:16, 8 seconds, 24fps.
[ROBO-CAT] [CASTLE] [STYLE]
Scene: a soft morning sky with pastel pink and blue clouds. The CASTLE slowly appears through the parting clouds, small waterfalls trickling from the floating island.
Action: ROBO-CAT gently floats down from the upper left with a tiny spinning propeller popping out of its backpack, lands softly on the grass in front of the castle door, turns to face the camera, tilts its head and gives a big friendly wave. Its chest light glows softly.
Camera: slow forward glide through the clouds toward the castle, ending in a calm, steady medium shot of ROBO-CAT in front of the castle.
Mood: welcoming, curious, cozy, the beginning of a big adventure.
```

### V3 火箭升空穿雲（9:16，8 秒）

```text
Vertical 9:16, 8 seconds, 24fps.
[ROCKET] [STYLE]
Scene: a friendly purple-brown volcano island with soft glowing orange lava lines under a clear blue sky.
Action: the ROCKET has already lifted off and rises steadily from the volcano, leaving a thick, soft, puffy white smoke trail with a gentle warm glow at its engine (no explosions, no bright flashes). It rises through a layer of fluffy white clouds, then emerges into a calm sky that slowly turns golden and then twilight blue with a few soft stars. In the last second the rocket gently tilts slightly to one side, as if its course is a little bit off.
Camera: starts low and wide with the volcano at the bottom, then slowly tilts up and follows the rocket, ending on the small rocket against the twilight sky.
Mood: exciting yet calm, full of wonder with a little mystery.
```

### V4 金 → 木專機飛行（9:16，6 秒）

```text
Vertical 9:16, 6 seconds, 24fps.
[AXIANG] [PLANE] [ROBO-CAT] [STYLE]
Scene: a dreamy sky full of soft pastel pink and white clouds with warm sunlight.
Action: the PLANE flies smoothly through the clouds; AXIANG pilots it from the front seat and waves cheerfully, his white scarf fluttering; ROBO-CAT sits in the back seat with its ears fluttering in the wind, looking ahead excitedly. Below on the left, a golden island with gears and a small golden castle slowly drifts away; ahead on the right, a lush green forest island with a giant treehouse comes into view.
Camera: smooth side-tracking shot moving alongside the plane, slowly turning toward the green forest island at the end.
Mood: breezy, cheerful, a gentle and happy journey.
```

### V5 綠洲餐廳開幕開場鏡頭（9:16，6 秒）

```text
Vertical 9:16, 6 seconds, 24fps.
[STYLE]
Scene: a desert oasis at a warm golden morning, pastel pink sky, sandy dunes and red rock formations. In the center is a cozy round clay restaurant with a green grassy dome roof dotted with little flowers, round wooden windows and an arched wooden door tied with a red ribbon. Colorful bunting flags and warm string lights hang along the roof edge; pots of sunflowers stand by the door; palm trees, cactus and a small blue pond are nearby. The wooden sign board above the door is completely blank and plain, with nothing written on it.
Action: friendly cartoon animal townsfolk (a turtle grandma with a blue headscarf and round glasses, an armadillo girl in an orange apron carrying a basket, a beaver in a green knitted vest and cap, a small meerkat with a green backpack) walk slowly toward the entrance from both sides, waving happily. Colorful balloons sway gently.
Camera: slow push-in toward the front door, then holds a still, steady frame of the entrance for the last second.
Mood: festive, warm, welcoming opening day.
```

> V5 的居民外觀照 `finale_front.webp`。
> 程式碼裡這幾位的名字請工作對話對照 `js/finale.js`；提示詞只寫外觀，不寫名字。

## 6. 交件與實作流程

1. **家長**用 Google Vids 依序生成：V4 → V3 → V5 → V1 → V2。
2. 每支下載原檔（1080p mp4），交給審查對話檢查三件事：畫面和角色、有沒有閃光、招牌是否空白。
3. **審查對話**通過後：
   - 原檔放 `art_inbox/video/<代號>.mp4`，推送；
   - 原檔太大（超過約 50 MB）就先壓縮再放。
4. **工作對話**實作：
   1. ffmpeg 壓縮、產生 poster，存成 `video/<代號>_v1.mp4` 和 `video/<代號>_v1.webp`；
   2. 共用播放器 `js/video.js`：負責 blob 播放、略過按鈕、1.5 秒等不到就跳過、釋放記憶體、減少動態效果判斷；
   3. 依第 1 節接上 5 個時機，以及預取時機；
   4. 加上 `player.videosSeen`（在 `migrate()` 補預設值）、設定頁的開關、「冒險回憶」重看入口；
   5. `js/video.js` 加入 `SHELL`，影片和 poster **不加**；升 `CACHE` 和 `APP_VERSION`；
   6. 單元測試、E2E 測試（`__cgpNoVideo`）。
5. 可以先只做 1 支（建議 V4）上線試用，確認手機（尤其 iPhone）播放順暢，再做其餘 4 支。

## 7. 第二批（名額有剩再做）

- 木島 → 水島的出發過場；
- 水島 → 火島的出發過場；
- 爬樹洞王者挑戰通關（等該功能開發）。
