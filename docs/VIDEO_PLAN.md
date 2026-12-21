# AI 短影片規劃（Google Vids，6 支）

> 2026-12-20 家長提出：評估 App 哪些地方適合改用 AI 生成的短影片，並把效能考慮進去。
> 2026-12-21 家長改版：
> - 第 100 格綠洲餐廳開幕的「動作鏡」做成影片，共 4 支；對話、孩子出場、大合照照舊；
> - 保留金 → 木專機、火島火箭升空；
> - 拿掉第一次開啟的歡迎片。
>
> 本文件是規劃，**還沒有實作**；程式由工作對話執行。

## 0. 前提與結論

**Google Vids 的條件**
- 2027/1/31 前約 25 支免費。
- 每支 3～15 秒，720p 或 1080p，16:9 或 9:16，24fps。
- 一定有背景，**做不出透明疊加**；想改任何地方都要重新生成。

**結論**
- **只把「一次性的劇情過場」做成影片**，共 6 支。
- 常出現的動畫（加點、兌換、擲骰、寶箱、成就劇場）維持現在的 CSS：
  - 它們需要立刻回饋，影片載入會延遲；
  - 它們需要透明背景，影片做不到；
  - 天天看影片會膩，也耗流量。
- Lottie 也不需要：要多引入約 250 KB 的函式庫，現有 161 組 CSS 動畫已經夠用。
- 影片**只演動作，不演對話**：
  - 對話、孩子的名字、孩子自選的角色，照樣用現在的圖片和對話框；
  - AI 影片沒辦法畫出孩子自選的角色，也寫不出正確的中文字。
- 每支影片的**最後一格，構圖要接近原本那張劇情圖**：播完換回靜態圖接對話，畫面才不會跳。
- 這 6 個時機**原本都已經有靜態圖劇情**。影片失敗時，靜態劇情就是現成的備案。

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
| 第 100 格的對話鏡（鏡 2、3、5、6）、大合照（鏡 9）、結束卡片（鏡 10） | 要顯示台詞、孩子名字、孩子的角色；大合照是孩子自己排 |
| 第一次開啟的歡迎片 | 家長 12-21 拿掉，額度留給第 100 格（列入第二批） |
| 木島 → 水島、水島 → 火島 | 適合，但名額不夠，**列為第二批** |

## 1. 六支影片總表（依生成順序）

| # | 代號 | 內容 | 秒數 | 比例 | 播放時機 |
|---|---|---|---|---|---|
| V4 | `flight` | 金 → 木專機飛行 | 6 | 9:16（全螢幕） | 金島到木島飛行過場 `flightScene`，第 1 張（`images/flight/fly.webp`）之前 |
| V3 | `rocket` | 火島火箭升空穿雲 | 8 | 16:9（劇情框） | 火島第 100 格發射，取代 `launch_far` → `rocket_sky` 那幾張，接「火箭會飛到哪裡呢？（待續）」 |
| E1 | `fn_open` | 第 100 格鏡 1：開幕當天的餐廳門口 | 6 | 16:9（劇情框） | 開幕演出一開始，播完接 J-1 和旁白 2 句 |
| E2 | `fn_rocket` | 第 100 格鏡 4：火箭降落在餐廳旁 | 8 | 16:9（劇情框） | 旁白「天上傳來轟——」之後，**取代「畫面震一下＋白光一閃」**，播完接 J-4 和鏡 5 |
| E3 | `fn_laugh` | 第 100 格鏡 7：大家在長桌旁笑成一團 | 6 | 16:9（劇情框） | 鏡 6「火星套餐」之後，播完接 J-5 和旁白「大家開心地笑了起來」 |
| E4 | `fn_parade` | 第 100 格鏡 8：五島代表和萊莫到場 | 10 | 16:9（劇情框） | **取代謝幕遊行**，播完接陸龜奶奶那句，再進鏡 9 大合照 |

- 每個孩子每支只會自動播 1 次，之後可以在「冒險回憶」重看。
- 代號保留 V3、V4，讓舊的討論對得上；V1、V2、V5 已經併入 E 系列或拿掉。

**額度**
- 6 支，每支平均重做 3～4 次，共約 20～24 次，**只剩 1～5 次備用，很緊**。
- 建議：
  - 每支先用 720p 試做；
  - 構圖不對就先改提示詞再生成，不要連續重抽；
  - E4 角色最多，可能要多重做，額度不夠就**優先保 E4、E2**。

**生成順序**：V4 → V3 → E1 → E2 → E3 → E4。先做角色少、有參考圖的，練熟提示詞後再做角色多的。

### 第 100 格開幕：每一鏡怎麼演

| 鏡 | 原本 | 改成 |
|---|---|---|
| 1 門口 | J-1 靜態圖＋旁白 2 句 | **E1 影片** → J-1（程式疊「綠洲餐廳」招牌）＋旁白 2 句 |
| 2、3 開幕大餐 | J-2＋尼尼、萊莫、小莉、小齒一家的對話 | 不變 |
| 4 火箭 | 旁白 → J-1 震動、沙塵白光一閃 → J-4 | 旁白（J-1）→ **E2 影片** → J-4 |
| 5、6 伊格尼 | J-4／J-2＋對話 | 不變 |
| 7 笑成一團 | J-5＋旁白 | **E3 影片** → J-5＋旁白 |
| 8 謝幕遊行 | J-6＋五島角色一組一組出現、4 組對話 | **E4 影片** → J-6＋陸龜奶奶「五座島的朋友都到齊了！來，大家一起拍張照吧！」 |
| 9 大合照 | 孩子自己排、「喀擦」 | 不變 |
| 10 結束卡片 | 合照縮圖＋通關獎勵 | 不變 |

### 各支影片的注意事項

- **V4 專機**：照原圖 `images/flight/fly.webp`，阿翔駕駛、機器貓坐後座。這是全螢幕過場，用 9:16。
- **V3 火島火箭升空**：
  - 現有的 `engine_whiteout.webp`（引擎白光）會讓整個畫面變白，影片**不要重現**這種亮度突變。
  - 影片最後，火箭要「稍微偏一點」，呼應原本劇情的「航線好像偏了一點點」。
  - 伊格尼不入鏡，避免長相對不上。
  - 火箭外觀和 E2 是同一枝（第 4 節的 ROCKET）。
- **E1 開幕門口**：
  - 照原圖 `finale_front.webp`：圓頂土屋、草皮屋頂、彩旗燈串、向日葵、綠洲水池，4 位居民從兩邊走來。
  - **招牌一定要空白**，最後 1 秒鏡頭要停住不動。「綠洲餐廳」幾個字之後在 J-1 上由程式疊上去，影片本身不疊字。
  - AI 如果一直在招牌上寫怪字，就請它把鏡頭停在門口、招牌在畫面外。
- **E2 火箭降落**：
  - 照原圖 `finale_rocket.webp`：火箭穩穩落在餐廳右邊，揚起柔和的沙塵。
  - 原本的「白光一閃」拿掉，改成慢慢降落，**對孩子比較溫和**。
  - 只有火箭，沒有角色；伊格尼在鏡 5 才用原本的站圖出場。
  - 招牌一樣要空白。
- **E3 笑成一團**：
  - 照原圖 `finale_laugh.webp`：餐廳裡，長桌上擺 5 道菜（烤肉串、章魚燒、千層蛋糕、珍珠奶茶、番茄湯）。
  - 桌後從左到右：萊莫（圍裙）、尼尼、伊格尼（拿清單板）、小莉（廚師帽）、阿翔。
  - 5 個角色、只有 6 秒，動作要很小：一起笑、拍手、輕輕晃動，不走位。
  - 嘴巴不要像在說話。
- **E4 五島代表到場**（家長 12-21）：
  - **不放機器貓和城堡**，改放五島代表人物，再加上萊莫，共 6 位：
    - 金島：小齒爸爸（齒輪叔叔）
    - 木島：森林小精靈
    - 水島：小白鯨（在湖裡，家長 12-21 由漁夫爺爺改）
    - 火島：伊格尼
    - 土島：尼尼
    - 加入：萊莫（水島來的健忘怪，現在在土島超市工作，提著購物籃）
  - 不畫孩子：孩子在 App 裡自選角色，畫出來的一定對不上。
  - 場景用 `finale_lake.webp`：傍晚的湖邊廣場、綠洲餐廳、彩旗燈串。
  - 原本遊行的 4 組對話（小精靈與小松鼠、漁夫爺爺與小白鯨噴水、洛洛、小齒爸爸）不再演出；小白鯨噴水改在影片裡演。
  - 大合照的角色**不變**：合照照樣有全部角色（`finale.js` 的 `CAST`）。影片只演五島代表和萊莫，其他朋友當作一起來了。
  - **原本遊行的程式要保留，當作備案**：影片關閉、失敗、離線，或手機設定了減少動態效果時，照樣演原本的謝幕遊行。
  - 招牌一樣要空白，最後 1.5 秒鏡頭停住不動。
- **第 100 格重玩**（`opt.skip`）：本來就會略過對話和遊行，也不播影片；要看影片可以到「冒險回憶」。

## 2. 效能與播放規格（6 支都一樣）

### 2-1 檔案規格

| 項目 | 規格 |
|---|---|
| 匯出 | Google Vids 匯出 1080p；比例照第 1 節（劇情框裡的用 16:9，全螢幕的用 9:16） |
| 顯示方式 | 16:9 影片放進原本 4:3 的劇情框，`object-fit: cover`，左右各裁掉約 1/8；所以**重要的人和動作要放在畫面中間 3/4** |
| 重新壓縮 | 用 ffmpeg 壓成 H.264 MP4，16:9 用 1280×720、9:16 用 720×1280，24fps、CRF 約 28、`+faststart` |
| 音軌 | **去掉**。音效照樣用 WebAudio 合成；靜音也才能自動播放 |
| 大小上限 | 每支 **2 MB**，目標約 1.2～1.5 MB，6 支合計少於 12 MB |
| Poster 圖 | 取第一格畫面存成 webp（約 60～120 KB），在影片開始前先顯示 |
| 檔名 | `video/<代號>_v1.mp4`、`video/<代號>_v1.webp`（換新影片就升成 `_v2`，同檔名換檔不會立刻生效） |

參考壓縮指令（工作對話使用）：

```bash
ffmpeg -i in.mp4 -an -vf "scale=1280:720,fps=24" -c:v libx264 -profile:v main -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart video/rocket_v1.mp4
```

```bash
ffmpeg -i video/rocket_v1.mp4 -frames:v 1 -q:v 80 video/rocket_v1.webp
```

### 2-2 什麼時候下載

- **不放進 `sw.js` 的 `SHELL`**：安裝時不下載，用到時才下載，存進快取 `cgp-img-v1`，跟圖片同一套處理。
- **提早預取**，在不打擾孩子的時候先在背景下載：

| 影片 | 預取時機 |
|---|---|
| E1～E4（第 100 格 4 支，約 6 MB） | 土島走到第 95 格以後，一支一支依序下載 |
| V3 | 火島走到第 90 格以後 |
| V4 | 金島走到第 90 格以後 |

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
- 第 100 格的 4 支各自獨立判斷：其中一支失敗，只有那一鏡改回靜態圖，其他照播。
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
- 舊存檔裡**已經演過**的劇情（例如已經通過火島），不補播影片；只在「重看」裡出現。

### 2-8 E2E 測試

- 測試環境注入 `__cgpNoVideo`（比照 `__cgpNoTheater`），預設略過影片，避免拖慢測試或讓測試不穩定。
- 另寫 1 個專門的測試：
  - 影片檔案不存在時，1.5 秒內會接回原本的靜態劇情；
  - E4 不播時，第 100 格照樣演出原本的謝幕遊行；E4 播完後，接陸龜奶奶那一句再進入鏡 9 排大合照；
  - E2 不播時，照原本的「畫面震一下 → 換成火箭落地圖」，但**拿掉白光一閃**；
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

| 角色／場景 | 參考原圖 | 用在 |
|---|---|---|
| 機器貓 | `images/mascot.webp` | V4 |
| 阿翔與專機 | `images/flight/fly.webp` | V4、E3（阿翔） |
| 火箭 | `images/fire/task/rocket_sky.webp`、`images/earth/finale/finale_rocket.webp` | V3、E2 |
| 開幕當天的餐廳門口（J-1） | `images/earth/finale/finale_front.webp` | E1 |
| 火箭落地（J-4） | `images/earth/finale/finale_rocket.webp` | E2 |
| 餐廳裡笑成一團（J-5） | `images/earth/finale/finale_laugh.webp` | E3 |
| 湖邊廣場（J-6） | `images/earth/finale/finale_lake.webp` | E4 |
| 小齒爸爸（齒輪叔叔） | `images/gold/technician2.webp` | E4 |
| 森林小精靈 | `images/wood/elf.webp` | E4 |
| 小白鯨 | `images/water/npc/beluga.webp` | E4 |
| 萊莫 | `images/water/npc/monster_surprised.webp` | E3、E4 |
| 伊格尼 | `images/fire/npc/igni_calm2.webp` | E3、E4 |
| 尼尼 | `images/earth/npc/nini_happy.webp` | E3、E4 |
| 小莉 | `images/earth/npc/xiaoli_smile.webp` | E3 |

```text
ROBO-CAT: a small chubby robot cat mascot with a creamy white glossy body, pointed cat ears with blue glowing inner ears and small golden ear pods, a big glossy black face screen showing two glowing cyan-blue happy eyes and little pink cheeks, a glowing golden orb antenna on top of its head, a round glowing cyan light on its chest, navy blue hands and feet, and a golden-brown backpack with a spiral pattern.

AXIANG: a cute chibi young pilot boy with a brown leather aviator cap with goggles pushed up, a blue flight jacket and a white scarf.

PLANE: a cute rounded blue-and-white small airplane with gold trim and a golden propeller.

ROCKET: a cute, rounded, chunky cream-colored cartoon rocket with a big red nose cone, red fins, one round glowing orange porthole and a small grey hatch door.

RESTAURANT: a cozy round clay restaurant in a desert oasis, with a green grassy dome roof dotted with little flowers, round wooden windows, an arched wooden door tied with a red ribbon, warm string lights and colorful bunting flags along the roof edge, pots of sunflowers, vegetable crates and colorful balloons by the door, palm trees, cactus and a small blue pond nearby, sandy dunes and red rock formations behind. The wooden sign board above the door is completely blank and plain, with nothing written on it.

GEARDAD (Gold Island): a friendly young man with messy brown hair and clear work goggles pushed up on his head, a cream long-sleeve shirt under navy denim overalls with little golden gear patches, a tan tool belt, brown work boots, holding a silver wrench.

ELF (Wood Island): a tiny forest fairy child with a big brown acorn-cap hat, brown hair, rosy cheeks, a green leaf dress with a vine belt, translucent glowing wings, holding a small twig wand with a bud on top.

BELUGA (Water Island): a small, round, chubby baby beluga whale with soft white-and-pale-blue skin, a big rounded forehead, shiny black eyes, rosy pink cheeks and a gentle smile; it swims in the water.

LEMO: a tall, round, friendly purple-blue monster with two small cream-colored horns, a cream-and-orange knitted beanie, big shiny eyes, a light lavender round belly, and mismatched socks (one striped, one polka-dot); about one and a half times taller than the others; a little clumsy and sweet.

IGNI (Fire Island): a young inventor boy with spiky flame-shaped orange-red hair, brass goggles on his forehead, a white t-shirt under navy overalls, orange work gloves, a brown tool belt with a wrench and screwdriver, brown boots.

NINI (Earth Island): a small fennec fox with huge pink-lined ears, warm orange-tan fur, brown aviator goggles on its head, a teal scarf, a sand-colored jumpsuit and a big fluffy tail; very energetic and jumpy.

XIAOLI: a gentle pale cream-colored fennec fox chef with huge pink-lined ears, a puffy white chef hat, a light pink long-sleeve shirt and a sage-green apron with a small carrot patch, and a fluffy cream tail.

STYLE: bright, saturated, soft clay-like 3D animation, warm gentle light, children's picture-book mood. Slow smooth camera movement. No flashing lights, no strobing, no sudden brightness changes, no rapid cuts, no text, no letters, no words. Characters do not talk; their mouths only smile or laugh.
```


## 5. 提示詞

使用方式：把第 4 節對應角色的描述，貼進方括號 `[ ]` 的位置。
16:9 的影片會放進 4:3 的劇情框，左右各裁掉約 1/8，所以每段都寫了「keep the main action in the center」。

### V4 金 → 木專機飛行（9:16，6 秒）

```text
Vertical 9:16, 6 seconds, 24fps.
[AXIANG] [PLANE] [ROBO-CAT] [STYLE]
Scene: a dreamy sky full of soft pastel pink and white clouds with warm sunlight.
Action: the PLANE flies smoothly through the clouds; AXIANG pilots it from the front seat and waves cheerfully, his white scarf fluttering; ROBO-CAT sits in the back seat with its ears fluttering in the wind, looking ahead excitedly. Below on the left, a golden island with gears and a small golden castle slowly drifts away; ahead on the right, a lush green forest island with a giant treehouse comes into view.
Camera: smooth side-tracking shot moving alongside the plane, slowly turning toward the green forest island at the end.
Mood: breezy, cheerful, a gentle and happy journey.
```

### V3 火島火箭升空穿雲（16:9，8 秒）

```text
Horizontal 16:9, 8 seconds, 24fps. Keep the main action in the center of the frame.
[ROCKET] [STYLE]
Scene: a friendly purple-brown volcano island with soft glowing orange lava lines under a clear blue sky.
Action: the ROCKET has already lifted off and rises steadily from the volcano, leaving a thick, soft, puffy white smoke trail with a gentle warm glow at its engine (no explosions, no bright flashes). It rises through a layer of fluffy white clouds, then emerges into a calm sky that slowly turns golden and then twilight blue with a few soft stars. In the last second the rocket gently tilts slightly to one side, as if its course is a little bit off.
Camera: starts low and wide with the volcano at the bottom, then slowly tilts up and follows the rocket, ending on the small rocket against the twilight sky.
Mood: exciting yet calm, full of wonder with a little mystery.
```

### E1 第 100 格鏡 1：開幕當天的餐廳門口（16:9，6 秒）

```text
Horizontal 16:9, 6 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [STYLE]
Scene: the RESTAURANT on its opening day, on a warm golden morning with a pastel pink sky and a few puffy clouds.
Action: friendly cartoon animal townsfolk — a turtle grandma with a blue headscarf and round glasses, an armadillo girl in an orange apron carrying a basket, a beaver in a green knitted vest and cap, and a small meerkat with a green backpack — walk slowly toward the entrance from both sides, waving happily. The bunting flags flutter softly and the balloons sway gently.
Camera: slow push-in toward the front door, then holds a still, steady frame of the whole restaurant front for the last second, matching a calm wide view of the entrance.
Mood: festive, warm, welcoming opening day.
```

### E2 第 100 格鏡 4：火箭降落在餐廳旁（16:9，8 秒）

```text
Horizontal 16:9, 8 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [ROCKET] [STYLE]
Scene: the RESTAURANT on the left side of the frame, open sand on the right, warm pastel pink morning sky.
Action: the ROCKET appears high in the sky and slowly, steadily descends upright, with a soft warm glow under it and gentle puffs of white smoke. It lands softly on the sand to the right of the restaurant, stirring up a gentle, slow cloud of beige sand dust that drifts away. The balloons by the door sway a little from the breeze. The rocket stands still and steady.
Camera: a calm wide shot that slowly tilts down following the rocket from the sky to the ground, then holds still on the restaurant and the landed rocket side by side for the last 1.5 seconds.
Mood: surprising but gentle and safe, a happy arrival. No explosions, no bright flashes, no shaking.
```

### E3 第 100 格鏡 7：大家在長桌旁笑成一團（16:9，6 秒）

```text
Horizontal 16:9, 6 seconds, 24fps. Keep the main action in the center of the frame.
[LEMO] [NINI] [IGNI] [XIAOLI] [AXIANG] [STYLE]
Scene: inside the cozy round clay restaurant: warm orange clay walls, wooden ceiling beams, colorful bunting flags and warm string lights, a glowing pendant lamp, two round windows showing palm trees, a small chalkboard on the left wall, an arched wooden door on the right. A long table with a cream tablecloth holds five dishes: grilled meat skewers, takoyaki balls, a layered chocolate cake, a bubble milk tea and a bowl of tomato soup.
Action: behind the table, from left to right, LEMO wearing a red-brown apron, NINI, IGNI holding a small clipboard, XIAOLI, and AXIANG all laugh happily together; they clap, giggle, raise their arms and sway gently in place, without walking around.
Camera: a slow, gentle push-in toward the table, then holds still on the whole group for the last second.
Mood: cozy, joyful, warm laughter among friends.
```

### E4 第 100 格鏡 8：五島代表和萊莫到場（16:9，10 秒）

```text
Horizontal 16:9, 10 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [GEARDAD] [ELF] [BELUGA] [IGNI] [NINI] [LEMO] [STYLE]
Scene: a desert oasis lakeside plaza at a warm golden sunset, pastel pink and orange sky. The RESTAURANT is on the left, its string lights glowing softly; on the right is a calm blue oasis lake with cattails and rounded red rocks.
Action:
0-2s: NINI stands in the middle of the plaza, bouncing happily and waving toward the edges of the frame, welcoming friends; LEMO stands beside NINI holding a woven shopping basket full of fruit and vegetables, waving shyly.
2-5s: ELF flutters in gently from the left, leaving a few soft green leaf sparkles; BELUGA pops its head up out of the lake on the right and blows a small, soft, sparkling water spout, smiling.
5-8s: GEARDAD walks in from the left, waving his wrench cheerfully; IGNI steps out of the restaurant door, smiling and waving.
8-10s: NINI, LEMO, ELF, GEARDAD and IGNI stand together side by side in front of the glowing restaurant, with BELUGA floating at the lake edge right next to them, all waving at the camera with big smiles, while a few soft pastel paper petals drift down. Hold this final frame steady.
Camera: a slow, smooth wide shot that gently pushes in toward the group, then stays still for the last 1.5 seconds.
Mood: warm, joyful, a heartfelt reunion of good friends celebrating the end of a big adventure. No fireworks flashes.
```

### 生成小提醒

- **E3、E4 角色多**，AI 最容易把長相畫錯。請同時上傳角色原圖和場景原圖（如果 Vids 可以上傳）。
- **E4 畫錯時的退路**：
  - 改成「大家已經在餐廳前，一起轉身向鏡頭揮手」，不演一位一位到場；
  - 或把秒數加到 12 秒，讓動作慢一點。
- 小白鯨只能在湖裡，不能上岸；噴水要小而溫和，不要整片水花。
- 角色的嘴巴不要像在說話：影片沒有聲音，看起來會很怪。
- 招牌（E1、E2、E4）一定要空白；寫了怪字就重做，或讓招牌落在畫面外。

## 6. 交件與實作流程

1. **家長**用 Google Vids 依序生成：V4 → V3 → E1 → E2 → E3 → E4。
2. 每支下載原檔（1080p mp4），交給審查對話檢查：
   - 畫面和角色；
   - 有沒有閃光或亮度突變；
   - 招牌是否空白；
   - 最後一格是否接近原本的劇情圖。
3. **審查對話**通過後：
   - 原檔放 `art_inbox/video/<代號>.mp4`，推送；
   - 原檔太大（超過約 50 MB）就先壓縮再放。
4. **工作對話**實作：
   1. ffmpeg 壓縮、產生 poster，存成 `video/<代號>_v1.mp4`、`video/<代號>_v1.webp`；
   2. 共用播放器 `js/video.js`：
      - 負責 blob 播放、略過按鈕、1.5 秒等不到就跳過、釋放記憶體、減少動態效果的判斷；
      - 可以全螢幕播（V4），也可以放進劇情框播（其他 5 支）；
   3. 依第 1 節接上 6 個時機和預取時機；第 100 格照「每一鏡怎麼演」表修改 `js/finale.js`；
   4. 加上 `player.videosSeen`（在 `migrate()` 補預設值）、設定頁的開關、「冒險回憶」重看入口；
   5. `js/video.js` 加入 `SHELL`，影片和 poster **不加**；升 `CACHE` 和 `APP_VERSION`；
   6. 單元測試、E2E 測試（`__cgpNoVideo`）。
5. 建議分兩次上線：
   1. 先上 V4 一支，確認手機（尤其 iPhone）播放順暢；
   2. 第 100 格 4 支等全部做好再一起上，避免開幕演出一下有影片、一下沒有。

## 7. 第二批（名額有剩，或 2027 年再做）

- 第一次開啟 App 的歡迎片（機器貓＋漂浮城堡，提示詞草稿保留如下）；
- 木島 → 水島的出發過場；
- 水島 → 火島的出發過場；
- 爬樹洞王者挑戰通關（等該功能開發）。

```text
CASTLE: a small fairy-tale floating castle with cream stone towers, red cone roofs topped with yellow flags and a wooden arched door, standing on a floating rocky island covered in green grass with hanging vines.

Vertical 9:16, 8 seconds, 24fps.
[ROBO-CAT] [CASTLE] [STYLE]
Scene: a soft morning sky with pastel pink and blue clouds. The CASTLE slowly appears through the parting clouds, small waterfalls trickling from the floating island.
Action: ROBO-CAT gently floats down from the upper left with a tiny spinning propeller popping out of its backpack, lands softly on the grass in front of the castle door, turns to face the camera, tilts its head and gives a big friendly wave. Its chest light glows softly.
Camera: slow forward glide through the clouds toward the castle, ending in a calm, steady medium shot of ROBO-CAT in front of the castle.
Mood: welcoming, curious, cozy, the beginning of a big adventure.
```
