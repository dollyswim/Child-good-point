# AI 短影片規劃（Google Vids，5 支）

> 2026-12-20 家長提出：評估 App 哪些地方適合改用 AI 生成的短影片，並把效能考慮進去。
> 2026-12-21 家長改版：
> - 第 100 格綠洲餐廳開幕的「動作鏡」做成影片；對話、孩子出場、大合照照舊；
> - 保留金 → 木專機、火島火箭升空；
> - 拿掉第一次開啟的歡迎片。
>
> 2026-12-21 家長再改：第 100 格合併成 2 支，劇情更連貫。
> - **開幕片 F1**：門口開幕 → 火箭降落 → 伊格尼走出來 → 大家在戶外笑成一團（原本的 E1、E2、E3 合併，笑的場景移到戶外）。
> - **聚集片 F3**：五島居民聚集，每島 2～3 位（原本的 E4）。
>
> 2026-12-21 家長第 3 次調整（**目前定案**）：
> - 看到火箭降落，大家的反應是**驚訝和崇拜**；
> - 「大家在戶外笑成一團」移到鏡 6（火星套餐）之後，拆成獨立的 **F2 笑成一團片**；
> - 所以 F1 只演「門口開幕 → 火箭降落 → 伊格尼走出來」。上面兩段只記錄演變過程，以下各節以第 3 次調整為準。
>
> 本文件是規劃；程式由工作對話執行。
> **實作進度**：2026-12-22 版本 525 第一次上線 **V4 專機**（`js/video.js` 共用播放器、`flightScene`、預取、`videosSeen`、設定開關、🎬 冒險回憶）；5 支影片都已轉檔放在 `video/`。
> 版本 526 做好 **V3 火箭分段停、第 100 格 F1～F3**（`js/fire.js`、`js/finale.js`）。家長 12-22 Android 實機播放正常，已推上 `main`；沒有 iPhone，iPhone 實機驗收先跳過。F1 觸地時間點取 8.2 秒（逐格看畫面）；`fn_laugh_v1_end.webp` 裁成 4:3（960×720），和影片放進劇情框的範圍一樣。

## 0. 前提與結論

**Google Vids 的條件**
- 2027/1/31 前約 25 支免費。
- 每支 3～15 秒，720p 或 1080p，16:9 或 9:16，24fps。
- 一定有背景，**做不出透明疊加**；想改任何地方都要重新生成。

**結論**
- **只把「一次性的劇情過場」做成影片**，共 5 支。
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

## 1. 五支影片總表（依生成順序）

| # | 代號 | 內容 | 秒數 | 比例 | 播放時機 |
|---|---|---|---|---|---|
| V4 | `flight` | **通用專機飛行**：阿翔開著專機飛過雲海（家長 12-21：所有搭專機到其他島的過場共用，機器貓不出現） | 6 | 9:16（全螢幕） | 每次搭專機的飛行過場 `flightScene`，取代「飛行中」那一段圖；起飛圖、降落圖照舊 |
| V3 | `rocket` | 火島火箭發射：倒數 → 點火升空 → 穿進雲裡（12-22 換成家長新做的 4:3 版） | 20 | **4:3**（劇情框，不用裁） | 火島第 100 格：從倒數 10 秒開始播，取代倒數的 11 張鏡頭和升空後的 `launch_far_zoom` → `launch_far` → `rocket_sky`，**分段停**插對話（見 V3 注意事項） |
| F1 | `fn_open` | 第 100 格開幕片：門口開幕 → 火箭降落 → 伊格尼走出來，大家驚訝又崇拜 | 13.9 | 16:9（劇情框） | 開幕旁白 2 句之後，詳見下表 |
| F2 | `fn_laugh` | 第 100 格笑成一團片：大家在戶外笑成一團 | 3.2 | 16:9（劇情框） | 鏡 6「火星套餐」之後，取代原本室內的鏡 7 |
| F3 | `fn_gather` | 第 100 格聚集片：五島居民聚集到湖邊廣場（14 位已聚在一起揮手） | 5 | 16:9（劇情框） | **取代謝幕遊行**，播完接陸龜奶奶那句，再進鏡 9 大合照 |

- 每個孩子每支只會自動播 1 次，之後可以在「冒險回憶」重看。
- 代號保留 V3、V4，讓舊的討論對得上。V1、V2、V5、E1～E4 已經合併成 F1～F3，或拿掉。

**額度**
- 5 支，每支平均重做 3～4 次，共約 15～20 次，**還有約 5～10 次備用**。
- F1、F3 角色多、時間長，最可能要多重做，備用額度先留給它們。
- 每支先用 720p 試做；構圖不對就先改提示詞再生成，不要連續重抽。

**生成順序**：V4 → V3 → F1 → F2 → F3。先做角色少、有參考圖的，練熟提示詞後再做角色多的。

### 第 100 格開幕：每一鏡怎麼演（家長 12-21 第 3 版，定案）

| 順序 | 原本 | 改成 |
|---|---|---|
| 1 | 鏡 1：J-1＋旁白 2 句 | J-1（程式疊「綠洲餐廳」招牌）＋旁白 2 句「今天是綠洲餐廳正式開幕的日子……」「大家都來了！」 |
| 2 | 鏡 4：旁白「天上傳來轟——」→ J-1 震動、白光一閃 → J-4 | **F1 開幕片**（14 秒）。原本旁白第 10 句刪掉，因為影片已經演出來；白光一閃也拿掉 |
| 3 | 鏡 5：J-4＋伊格尼 2 句、孩子 1 句 | 不變（J-4 招牌照樣疊字） |
| 4 | 鏡 6：J-2＋小莉「歡迎光臨！要不要先吃點東西？」、伊格尼「那我要一份火星套餐！」 | 台詞不變，**背景從 J-2 改成 J-4**，在戶外火箭旁邊說 |
| 5 | 鏡 7：J-5（室內）＋旁白「大家開心地笑了起來」 | **F2 笑成一團片**（6 秒，戶外）→ 停在影片最後一格＋同一句旁白 |
| 6 | 鏡 2、3：J-2＋尼尼、萊莫、小莉、小齒一家的成長台詞 | 不變，順序移到這裡：大家進餐廳，邊吃開幕大餐邊聊 |
| 7 | 鏡 8：謝幕遊行、4 組對話 | **F3 聚集片** → J-6＋陸龜奶奶「五座島的朋友都到齊了！來，大家一起拍張照吧！」 |
| 8 | 鏡 9 大合照、鏡 10 結束卡片 | 不變 |

- 故事變成：開幕 → 火箭轟隆降落、大家看呆了 → 伊格尼得意說明 → 小莉請他吃東西，他點火星套餐 → 大家在火箭旁笑成一團 → 進餐廳吃大餐聊成長 → 五島朋友到齊 → 大合照。
- 台詞內容一個字都不改，只調整順序和鏡 6 的背景。
- 室內的 J-5（`finale_laugh.webp`）不再出現在開幕演出裡；圖保留，不刪檔。
- 旁白「大家開心地笑了起來」顯示在 F2 的最後一格上：工作對話從影片擷取最後一格存成 `video/fn_laugh_v1_end.webp`。F2 沒播時，改用 J-4 當背景顯示這句。
- 家長 12-21 已確認採用新順序，也確認鏡 6 改在戶外火箭旁邊說。

### 各支影片的注意事項

- **V4 通用專機**（家長 12-21 改版）：
  - 所有搭阿翔專機的過場**共用這一支**：金 → 木、去土島、第 100 格全通後的專機路線、回土島第 0 格都一樣。
  - **聲音**（家長 12-27）：接回原檔的音軌，換成 `video/flight_v2.mp4`；設定「音效」關掉就安靜。
  - **後座**（家長 12-27）：由程式把孩子的角色畫進去（`js/video.js` 的 `TRACK`、`KID`），影片本身後座是空的；換影片要重量位置。
  - **機器貓不出現**，也**不畫任何島嶼**，只有阿翔、專機、雲海和彩虹，所以去哪座島都能用。
  - 用 `images/earth/trip/pilot_fly.webp`（通用飛行圖）當起始畫面，用 Vids 的「圖片」方式讓它動起來。
  - 播放位置：取代 `flightScene` 裡「飛行中」那一段（`fly.webp`、`gold_to_earth_fly.webp`、`pilot_fly.webp`）；金島小機場起飛圖、木島和土島的降落圖照舊；畫面上的「✈️ 起飛，前往○○島！」文字照樣由程式疊上。
  - 專機會常搭，所以：
    - 第一次播完後就存在快取裡，之後不用再下載；
    - 原本「去過的島可以略過」的按鈕照舊；
    - 不是「每人只播 1 次」：每次搭專機都播（設定頁關掉影片時，改回原本的飛行圖）。
  - 家長 12-21 生成時改成「往彩虹方向飛去」：專機轉向、飛向彩虹，最後被柔和的光點包圍，像穿過彩虹門。最後一格和起始畫面不同，剛好當「出發」的結尾，接降落圖或回到地圖都順。
  - **12-21 審查通過**，原檔存 `art_inbox/video/flight.mp4`：1080×1920、30fps、6.08 秒、2.8 MB、有音軌（實作時去掉、轉 720×1280／24fps）。逐格檢查亮度沒有突然變化（相鄰兩格平均亮度最多差 0.5／255），結尾光點柔和、不閃爍。
- **V3 火島火箭發射（12-22 換新版，定案）**：
  - 家長另外做了一支 4:3、20 秒的版本，照火島第 100 格現有的圖做，畫風、發射塔、座艙、灑水都一致，**取代**下面 12-21 那支 16:9 版。舊版改名 `art_inbox/video/rocket_old_16x9.mp4`，只留紀錄。
  - 原檔 `art_inbox/video/rocket.mp4`：1280×960、30fps、20.0 秒、13.8 MB、有音軌。實作時去掉音軌、轉 960×720／24fps；20 秒較長，大小上限放寬到 3 MB。
  - 鏡頭（換鏡頭的時間點用逐格亮度找出來的）：

    | 時間 | 畫面 | 對應現在的程式 |
    |---|---|---|
    | 0～10 秒 | 欄杆後的觀眾 → 火箭在發射台 → 座艙（伊格尼背影）→ 灑水 → 點火（約 9～10 秒慢慢變亮，不是閃光） | 倒數 10 → 1 的 `SHOT` 鏡頭 |
    | 約 10 秒 | 升空 | 倒數 0「升空！」 |
    | 10～15.27 秒 | 火箭離開發射台、越過發射塔 | `launch_far_zoom` |
    | 15.27～17.27 秒 | 遠景：火箭在天上，地面一片白煙 | `launch_far`（地面揮手） |
    | 17.27～20 秒 | 藍天裡往右上飛進雲裡 | `rocket_sky` |

  - **★ 2026-12-23 家長改定（取代下面的「分段停」和「音效全部保留」）**：
    - 換成有聲版：家長請 Codex 去掉指揮官人聲（原檔 `art_inbox/video/rocket_sound.mp4`，只剩點火、引擎、音樂），轉成 `video/rocket_v2.mp4`（960×720、24fps、CRF 28、AAC 96k 立體聲，2.1 MB）；poster 畫面一樣，沿用 `rocket_v1.webp`。舊的 `rocket_v1.mp4` 刪掉。
    - **不停住**：倒數 10 開始從 0 秒播，20 秒一口氣播完。升空後的台詞照影片時間當字幕（對話框，不用按）：11 秒「LIFTOFF！火箭成功升空！」、13 秒「火箭已經離開發射塔！」、15 秒「出發——飛向火星！」、16.8 秒「（地面上，大家用力揮手…）」、18.6 秒「（火箭穿過雲層，越飛越遠……）」，播完停在最後一格約 1.8 秒。拿掉「震動好大……」「通過最用力的那一段…」2 句。
    - 影片播完才切座艙靜態圖，座艙 2 句＋導航螢幕偏航伏筆 2 句（自己帶過），再出「待續」卡片。
    - **聲音**：設定頁「音效」開著才出聲（`CGPVideo.open(id, { sound })`：先靜音開始播，再取消靜音；瀏覽器擋就關回靜音接著播）。有影片時 App 只留倒數嗶聲（和洛洛無線電的嗶嗶），**引擎轟隆聲 `rumble` 不播**（影片已有）；沒有影片時照舊全部用 App 音效。冒險回憶重看也有聲。
  - **分段停（家長 12-22 選定；12-23 已改成上面的不停住）**：
    1. 倒數開始時從 0 秒播。原本的大數字、嗶聲、震動、洛洛數數、T－時鐘照舊疊在影片上，只是不再一秒換一張圖。**倒數 2 的 `V.flash()` 拿掉**（影片點火已經會變亮）；`V.shake()`、`rumble`、`buzz` 保留。
    2. 播到 **15.2 秒**（火箭剛越過發射塔，換鏡頭前）停住，講「LIFTOFF！火箭成功升空！」到「出發——飛向火星！」那 5 句。家長原本說 12.5 秒，但「火箭已經離開發射塔」這句對 15.2 秒的畫面比較合，所以改停在 15.2 秒。
    3. 接著播 15.27～**17.2 秒**（遠景）停住，講「（地面上，大家用力揮手，咚咚開心地跳起來）」。
    4. 切到座艙靜態圖 `cockpit.webp`，照原本講座艙那 2 句和導航螢幕偏航的伏筆（這段不用影片）。
    5. 回到影片，播 17.27～20 秒（飛進雲裡），停在最後一格講「（火箭穿過雲層，越飛越遠……）」，再出現「🚀 火箭會飛到哪裡呢？（待續）」卡片。
    - **音效全部保留（家長 12-22）**：影片不帶聲音，聲音照樣由程式產生，包括倒數嗶聲 `beep`、引擎低頻轟隆聲 `rumble`（倒數 3、2、1 逐漸變大，升空後 0.7 → 停住講話時 0.3 → 座艙 0.15 → 結束歸 0）、手機震動 `buzz`，時機照現在的程式。倒數 3 剛好對上影片約 7.5 秒的點火畫面。
    - 每次停住都定在當下那一格，不要黑畫面；第 4 步切回影片時從 17.27 秒開始（新鏡頭），不用接縫。
    - 重玩略過對話（`skip`）時一口氣播完 20 秒，再出卡片。
    - 影片關閉、失敗、離線、減少動態效果時，照原本的圖片演出（含倒數 2 的白光，維持現狀）。
  - 小問題，不修：座艙右邊的位子是空的（可以當成鏡頭就是孩子的眼睛）；開頭欄杆後的觀眾是看不清楚的小人。
- **V3 舊版（12-21，已被取代）**：
  - 現有的 `engine_whiteout.webp`（引擎白光）會讓整個畫面變白，影片**不要重現**這種亮度突變。
  - 影片最後，火箭要「稍微偏一點」，呼應原本劇情的「航線好像偏了一點點」。
  - 伊格尼不入鏡，避免長相對不上。
  - 火箭外觀和 F1 是同一枝（第 4 節的 ROCKET）。
  - **12-21 審查通過**，原檔存 `art_inbox/video/rocket.mp4`：1920×1080、30fps、7.52 秒、3.4 MB、有音軌（實作時去掉、轉 1280×720／24fps）。
    - 內容：火山發射 → 穿過雲層 → 天色慢慢變成黃昏、出現星星 → 最後約 1.5 秒火箭明顯往右上偏。偏的幅度比「稍微」大，但伏筆更清楚，保留。
    - 逐格檢查亮度：天色是慢慢變暗，相鄰兩格平均亮度最多差 1.3／255，沒有閃光；引擎火焰是暖橘色。
    - 火箭全程在畫面中間 12.5%～70% 之間，放進 4:3 劇情框裁掉左右也看得到。
- **F1 開幕片**（14 秒，3 段）：
  - 0～4 秒：開幕當天的餐廳門口（照 `finale_front.webp`），4 位土島居民從兩邊走來；尼尼、萊莫、小莉在門口迎接。
  - 4～10 秒：**火箭降落要有震撼感**（家長 12-21）：
    - 天空出現一道橘紅色的火光尾巴，火箭由遠而近、越來越大，噴著長長的火焰往下衝；
    - 快落地時減速，噴出的氣流把沙子吹成一大圈翻滾的沙浪；棕櫚樹被吹彎、彩旗狂飄、萊莫的毛線帽被吹飛、氣球亂晃；
    - 觸地那一刻用慢動作，地面輕輕一震，沙塵往四周炸開，再慢慢落下；
    - 火箭穩穩站好，引擎冒出幾縷白煙，沙塵散去（照 `finale_rocket.webp`）。
  - **大家的反應是驚訝和崇拜**（家長 12-21）：
    - 抬頭張大嘴巴、眼睛發亮，用手指著天空，不躲、不抱頭；
    - 風吹過來時壓住帽子、瞇起眼睛，但眼睛一直盯著火箭；
    - 火箭站穩後，大家發出「哇——」的讚嘆，開始拍手。
  - 10～14 秒：艙門打開，伊格尼走出來，自信地揮手；大家眼睛閃閃發亮、用力拍手歡呼、往前湊近看火箭，像在看大英雄。最後 1.5 秒停住。
  - 震撼感靠「**規模、氣勢、風、沙塵、慢動作**」，而不是閃光。給孩子看的底線：
    - **不要白光、不要閃爍、亮度不要突然變化**；火焰是暖橘色光，不是刺眼白光；
    - 鏡頭晃動只在觸地那一下，**1 秒以內、幅度小**；
    - 不要爆炸、不要東西壞掉、不要有人受傷或害怕。
  - 程式加碼（工作對話做）：影片沒有聲音，在火箭觸地那一刻，用 WebAudio 合成一聲低沉的「轟隆——」，手機支援的話再加輕微震動（`navigator.vibrate(200)`）。音效開關關閉時就不發聲。
  - **招牌一定要空白**；最後一格的構圖要接近 `finale_rocket.webp`（左邊餐廳、右邊火箭），播完換成 J-4 接鏡 5 才不會跳。
  - 孩子不入鏡：孩子在 App 裡自選角色，畫出來的一定對不上；孩子的台詞照樣在鏡 5 用原本的方式出現。
- **F1 定稿（12-22）**：家長用 Vids「增補」把 11.1 秒之後重新接上，交了兩版：
  - 第 2 版：11.1 秒硬切成伊格尼特寫，人群和餐廳不見了，不用；
  - **第 3 版採用**：同一個廣角鏡頭一路到底，伊格尼走下斜梯揮手，萊莫只有一隻、帽子留在沙地上，海狸只有一隻，接縫看不出來。
  - 兩版最後約 1 秒（13.93 秒以後）都是**整片白畫面**（亮度從 164 跳到 235），等於一次白光閃爍，已剪掉。
  - 定稿存 `art_inbox/video/fn_open.mp4`：1920×1080、30fps、13.93 秒；剪完後相鄰兩格亮度最多差 1.1／255。
- **F2 起始圖定稿（12-22）**：Gemini 畫好後修兩次（陸龜奶奶改回藍頭巾、小莉縮小到跟尼尼差不多高、整群往中間靠），存 `art_inbox/video/ref/f2_start.jpg`（2000×1125）。8 位角色剛好不重複，招牌空白。萊莫只跟伊格尼差不多高，小問題，不修。
- **F2 定稿（12-22）**：Vids 圖片模式交 5.03 秒，前 4 秒是影片，最後約 1 秒又是整片白畫面（亮度跳到 235），已剪掉。
  - 動作是「大家先平靜站好 → 一起笑開 → 最後慢慢收回平靜」。8 位角色從頭到尾沒有變形，也沒有重複。
  - 「大家開心地笑了起來」這句旁白要配笑的畫面，所以剪在**大家笑得最開的第 95 格（3.2 秒）**，後面收回平靜的部分不用。
  - 定稿 `art_inbox/video/fn_laugh.mp4`：1920×1080、30fps、3.2 秒，相鄰兩格亮度最多差 0.3／255。
  - 結尾定格圖 `art_inbox/video/fn_laugh_end.png`（就是第 95 格）。實作時轉成 `video/fn_laugh_v1_end.webp`，影片播完接著顯示這張配旁白，接縫看不出來。
- **F2 做法改版（家長 12-21）**：角色越多 AI 越容易變形、重複（F1 在 11.2 秒後出現兩隻萊莫、兩隻海狸），所以 F2 改成：
  1. 先用 Gemini 畫一張「大家在火箭旁笑成一團」的起始圖（16:9），審查通過；
  2. 再用 Vids「圖片」方式，生成 **4 秒**、只有笑和拍手的小動作，鏡頭不動。
- **F1 審查（12-21）**：0～11.1 秒可用；11.2 秒畫面跳一下，之後萊莫、海狸各變兩隻，萊莫被吹飛的帽子又回到頭上。補救：用 11.1 秒那一格當起始圖補 4 秒後段，或剪到 11.1 秒、最後一格停 1.5 秒。
- **F2 笑成一團片**（原規劃 6 秒，改成 4 秒）：
  - 接在鏡 6「那我要一份火星套餐！」之後，場景是戶外：左邊餐廳、右邊火箭（和 J-4 同一個構圖）。
  - 伊格尼、小莉、尼尼、萊莫和 4 位土島居民圍在一起，聽到「火星套餐」笑成一團：拍手、彎腰大笑、互相搭肩、輕輕晃動。
  - 6 秒很短，動作要小、不走位；嘴巴只笑，不像在說話。
  - 最後 1 秒停住，這一格會拿來顯示旁白「大家開心地笑了起來」。
  - 招牌一樣要空白。
- **F3 聚集片**（12 秒）：
  - 場景照 `finale_lake.webp`：傍晚的湖邊廣場、綠洲餐廳、彩旗燈串。
  - **五島居民聚集，每島 2～3 位，共 14 位**（家長 12-21）：

    | 島 | 角色 | 怎麼出現 |
    |---|---|---|
    | 土島（主人，一開始就在） | 尼尼、萊莫、小莉 | 站在廣場中間迎接大家 |
    | 金島 | 小齒爸爸、阿翔 | 從左邊走進來 |
    | 木島 | 森林小精靈、小松鼠、小兔子 | 小精靈飛進來，小動物從左邊跳進來 |
    | 水島 | 漁夫爺爺（岸上）、小白鯨、燈籠魚（湖裡） | 漁夫爺爺從右邊走來，海中生物從湖裡探頭 |
    | 火島 | 伊格尼、洛洛、米斯 | 伊格尼從餐廳走出來，洛洛、米斯從右邊走來 |

  - 角色很多，不要一位一位進場，改成**分兩波從四面八方聚過來**，最後大家在餐廳前圍成一群一起揮手，停住 1.5 秒。
  - 小白鯨只能在湖裡，噴水要小而溫和。
  - 大合照的角色**不變**：合照照樣有全部角色（`finale.js` 的 `CAST`）。影片沒畫到的朋友，當作一起來了。
  - 原本遊行的 4 組對話（小精靈與小松鼠、漁夫爺爺與小白鯨噴水、洛洛、小齒爸爸）不再演出；小白鯨噴水改在影片裡演。
  - **原本遊行的程式要保留，當作備案**：影片關閉、失敗、離線，或手機設定了減少動態效果時，照樣演原本的謝幕遊行。
  - 招牌一樣要空白。
- **第 100 格重玩**（`opt.skip`）：本來就會略過對話和遊行，也不播影片；要看影片可以到「冒險回憶」。
- **F1 失敗時的備案**：照原本的「旁白第 10 句 → J-1 震一下 → 換成 J-4」，保留震動和「轟隆」音效，但**拿掉白光一閃**；鏡 5 以後照常演出。
- **F2 失敗時的備案**：直接在 J-4 上顯示旁白「大家開心地笑了起來」，接著進鏡 2、3。

## 2. 效能與播放規格（5 支都一樣）

### 2-1 檔案規格

| 項目 | 規格 |
|---|---|
| 匯出 | Google Vids 匯出 1080p；比例照第 1 節（劇情框裡的用 16:9，全螢幕的用 9:16） |
| 顯示方式 | 16:9 影片放進原本 4:3 的劇情框，`object-fit: cover`，左右各裁掉約 1/8；所以**重要的人和動作要放在畫面中間 3/4** |
| 重新壓縮 | 用 ffmpeg 壓成 H.264 MP4，16:9 用 1280×720、9:16 用 720×1280，24fps、CRF 約 28、`+faststart` |
| 音軌 | **去掉**。音效照樣用 WebAudio 合成；靜音也才能自動播放 |
| 大小上限 | 每支 **2 MB**（F1 14 秒可放寬到 2.5 MB），目標約 1.2～2 MB，5 支合計少於 9 MB |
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
| F1、F2、F3（第 100 格 3 支，約 5 MB） | 土島走到第 95 格以後，一支一支依序下載 |
| V3 | 火島走到第 90 格以後 |
| V4 | 金島走到第 90 格以後；全通後只要有專機可搭就先下載 |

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
- 第 100 格的 3 支各自獨立判斷：其中一支失敗，只有那一段改回原本的演法，其他照播。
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
  - F3 不播時，第 100 格照樣演出原本的謝幕遊行；F3 播完後，接陸龜奶奶那一句再進入鏡 9 排大合照；
  - F1 不播時，照原本的「旁白第 10 句 → 畫面震一下 → 換成火箭落地圖」，但**拿掉白光一閃**；
  - F2 不播時，旁白「大家開心地笑了起來」改顯示在 J-4 上；
  - 「略過」按鈕可以按。

## 3. 給孩子看的畫面原則（每支都要檢查）

- 不閃光、不頻閃、不快速剪接；亮度不可以突然全白或全黑。
- 鏡頭慢慢移動，不要甩鏡、不要快速旋轉。
- 唯一例外：F1 火箭觸地時可以有 1 秒以內、幅度小的鏡頭晃動（家長 12-21 要震撼感）。
- 明亮、飽和、柔和，和遊戲的黏土 3D 畫風一致。
- 不要有文字或字母：AI 寫的字常常是亂碼。
- 不要恐怖或衝突的畫面（火只能是溫和的火焰和蓬鬆白煙，不要爆炸）。
- 生成後由家長或審查對話逐支檢查，再存入 `art_inbox/video/`。

## 4. 角色與場景固定描述（每段提示詞都原文照貼）

> AI 影片很難讓角色每支都長得一樣。
> 如果 Vids 有「以圖片產生影片」或上傳參考圖的選項，請**同時上傳表格裡的原圖**，效果會穩定很多。

| 角色／場景 | 參考原圖 | 用在 |
|---|---|---|
| 阿翔與專機（通用飛行圖） | `images/earth/trip/pilot_fly.webp` | V4 |
| 阿翔 | `images/gold/pilot2.webp` | F3 |
| 火箭 | `images/fire/task/rocket_sky.webp`、`images/earth/finale/finale_rocket.webp` | V3、F1 |
| 開幕當天的餐廳門口（J-1） | `images/earth/finale/finale_front.webp` | F1 |
| 火箭落地（J-4） | `images/earth/finale/finale_rocket.webp` | F1、F2 |
| 湖邊廣場（J-6） | `images/earth/finale/finale_lake.webp` | F3 |
| 尼尼 | `images/earth/npc/nini_happy.webp` | F1、F2、F3 |
| 萊莫 | `images/water/npc/monster_surprised.webp` | F1、F2、F3 |
| 小莉 | `images/earth/npc/xiaoli_smile.webp` | F1、F2、F3 |
| 伊格尼 | `images/fire/npc/igni_calm2.webp` | F1、F2、F3 |
| 土島 4 位居民 | `finale_front.webp` 裡的樣子 | F1、F2 |
| 小齒爸爸（齒輪叔叔） | `images/gold/technician2.webp` | F3 |
| 森林小精靈 | `images/wood/elf.webp` | F3 |
| 小松鼠 | `images/earth/trip/squirrel_hazel.webp` | F3 |
| 小兔子 | `images/wood/party/bunny_cut.webp` | F3 |
| 漁夫爺爺 | `images/water/npc/fisherman.webp` | F3 |
| 小白鯨 | `images/water/npc/beluga.webp` | F3 |
| 燈籠魚 | `images/water/npc/anglerfish.webp` | F3 |
| 洛洛 | `images/fire/npc/lolo_happy.webp` | F3 |
| 米斯 | `images/fire/npc/mis_happy.webp` | F3 |

> F1、F2、F3 角色多，Vids 能上傳的參考圖可能有張數限制；優先上傳場景圖，加上最容易畫錯的角色（萊莫、尼尼、伊格尼、洛洛）。

```text
ROBO-CAT: a small chubby robot cat mascot with a creamy white glossy body, pointed cat ears with blue glowing inner ears and small golden ear pods, a big glossy black face screen showing two glowing cyan-blue happy eyes and little pink cheeks, a glowing golden orb antenna on top of its head, a round glowing cyan light on its chest, navy blue hands and feet, and a golden-brown backpack with a spiral pattern.

AXIANG: a cute chibi young pilot boy with a brown leather aviator cap with goggles pushed up, a blue flight jacket and a white scarf.

PLANE: a cute rounded small open-cockpit airplane with a cream-white body, sky-blue wings and nose, a blue tail with a yellow star, gold trim around the cockpit and round windows, a golden propeller and two black wheels.

ROCKET: a cute, rounded, chunky cream-colored cartoon rocket with a big red nose cone, red fins, one round glowing orange porthole and a small grey hatch door.

RESTAURANT: a cozy round clay restaurant in a desert oasis, with a green grassy dome roof dotted with little flowers, round wooden windows, an arched wooden door tied with a red ribbon, warm string lights and colorful bunting flags along the roof edge, pots of sunflowers, vegetable crates and colorful balloons by the door, palm trees, cactus and a small blue pond nearby, sandy dunes and red rock formations behind. The wooden sign board above the door is completely blank and plain, with nothing written on it.

GEARDAD (Gold Island): a friendly young man with messy brown hair and clear work goggles pushed up on his head, a cream long-sleeve shirt under navy denim overalls with little golden gear patches, a tan tool belt, brown work boots, holding a silver wrench.

ELF (Wood Island): a small forest fairy child, about the same height as the fennec fox chef, usually flying, with a big brown acorn-cap hat, brown hair, rosy cheeks, a green leaf dress with a vine belt, translucent glowing wings, holding a small twig wand with a bud on top.

BELUGA (Water Island): a small, round, chubby baby beluga whale with soft white-and-pale-blue skin, a big rounded forehead, shiny black eyes, rosy pink cheeks and a gentle smile; it swims in the water.

LEMO: a tall, round, friendly purple-blue monster with two small cream-colored horns, a cream-and-orange knitted beanie, big shiny eyes, a light lavender round belly, and mismatched socks (one striped, one polka-dot); about one and a half times taller than the others; a little clumsy and sweet.

IGNI (Fire Island): a young inventor boy with spiky flame-shaped orange-red hair, brass goggles on his forehead, a white t-shirt under navy overalls, orange work gloves, a brown tool belt with a wrench and screwdriver, brown boots.

NINI (Earth Island): a small fennec fox with huge pink-lined ears, warm orange-tan fur, brown aviator goggles on its head, a teal scarf, a sand-colored jumpsuit and a big fluffy tail; very energetic and jumpy.

FISHER: a cheerful chubby grandpa with a woven straw sun hat, a big fluffy white beard and eyebrows, a round pink nose, a blue-and-white striped sweater, brown pants, black rubber boots, holding a wooden fishing rod.

SQUIRREL: a chubby round orange-red squirrel with a cream belly and cheeks and a huge fluffy tail, hugging a bundle of hazelnuts.

BUNNY: a small round fluffy white bunny with long floppy pink-lined ears and rosy cheeks.

LANTERN: a small round lavender anglerfish with big sparkly eyes, rosy cheeks and a glowing warm-yellow lantern bulb on its head; it swims in the water.

LOLO: a friendly dark charcoal-grey salamander with orange spots, a tail with soft glowing orange lava stripes, brass goggles on its head and a brown backpack with a green bedroll.

MIS: a cheerful young farmer with curly red hair, a woven straw hat, a cream shirt, green overalls and brown boots, hands a little muddy.

TOWNSFOLK: friendly cartoon desert animals — a turtle grandma with a blue headscarf and round glasses, an armadillo girl in an orange apron carrying a basket, a beaver in a green knitted vest and cap, and a small meerkat with a green backpack.

XIAOLI: a gentle pale cream-colored fennec fox chef with huge pink-lined ears, a puffy white chef hat, a light pink long-sleeve shirt and a sage-green apron with a small carrot patch, and a fluffy cream tail.

STYLE: bright, saturated, soft clay-like 3D animation, warm gentle light, children's picture-book mood. Slow smooth camera movement. No flashing lights, no strobing, no sudden brightness changes, no rapid cuts, no text, no letters, no words. Characters do not talk; their mouths only smile or laugh.
```


## 5. 提示詞

使用方式：把第 4 節對應角色的描述，貼進方括號 `[ ]` 的位置。
16:9 的影片會放進 4:3 的劇情框，左右各裁掉約 1/8，所以每段都寫了「keep the main action in the center」。

### V4 通用專機飛行（9:16，6 秒；用 `pilot_fly.webp` 當起始畫面）

```text
Vertical 9:16, 6 seconds, 24fps. Animate this image.
[AXIANG] [PLANE] [STYLE]
Scene: exactly the uploaded image: a bright pastel blue sky with a soft rainbow, a few small birds far away, and a sea of fluffy cream-white clouds below.
Action: the PLANE flies smoothly forward over the sea of clouds, gently bobbing up and down; its golden propeller spins; AXIANG smiles and waves cheerfully at the camera, his white scarf fluttering in the wind. Soft clouds drift past from right to left to show the plane is moving forward, and the little birds glide slowly. Only AXIANG is in the plane; no other characters, no islands, no land.
Camera: a steady tracking shot that keeps the plane in the center of the frame the whole time, with a very gentle sway; the last frame looks almost the same as the first frame.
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

### F1 第 100 格開幕片：門口開幕 → 火箭降落 → 伊格尼走出來（16:9，14 秒）

```text
Horizontal 16:9, 14 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [ROCKET] [TOWNSFOLK] [NINI] [LEMO] [XIAOLI] [IGNI] [STYLE]
Scene: the RESTAURANT on its opening day, on a warm golden morning with a pastel pink sky and a few puffy clouds. The restaurant stands on the left side of the frame; open sand is on the right.
Action:
0-4s: the TOWNSFOLK walk slowly toward the restaurant from both sides, waving happily; NINI, LEMO and XIAOLI stand by the front door welcoming them. The bunting flags flutter softly and the balloons sway.
4-10s: an epic, dramatic rocket landing. Everyone looks up with mouths wide open and sparkling eyes, pointing at the sky, as a long warm orange fire trail streaks across it; the ROCKET grows bigger and bigger as it roars down toward the ground, a long bright orange flame blasting from its engine. Near the ground it slows down, and its powerful exhaust blows the sand into a huge rolling ring of swirling sand waves; the palm trees bend in the strong wind, the bunting flags whip wildly, the balloons tug on their strings, and LEMO's knitted beanie flies off his head. Everyone holds on to their hats and squints into the wind but keeps staring at the rocket in awe, not hiding and not scared. The touchdown happens in dramatic slow motion: the ground gives one small thump and a big ring of sand dust bursts outward and then slowly settles. The rocket stands tall and steady, with a few wisps of white steam rising from its engine, and everyone gasps "wow!" and starts clapping.
10-14s: the rocket's hatch door opens and IGNI steps out, waving confidently with a proud smile. Everyone looks at him with shining, admiring eyes, cheering and clapping hard and leaning in to look at the amazing rocket, as if greeting a hero. Hold the final frame steady for the last 1.5 seconds, with the restaurant on the left and the rocket on the right.
Camera: a calm wide shot of the restaurant front; tilts up to follow the rocket in the sky and back down with it as it lands, with one small, brief camera shake (under one second) at the touchdown, then gently settles on the admiring crowd between the restaurant and the rocket.
Mood: festive opening, then an epic, powerful, jaw-dropping landing full of wonder and admiration. Impact comes from scale, wind, sand and slow motion only: the flame is a warm orange glow, never a white flash; no strobing, no sudden brightness changes, no explosions, nothing breaks.
```

### F2 第 100 格笑成一團片：大家在戶外笑成一團（16:9，6 秒）

```text
Horizontal 16:9, 6 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [ROCKET] [IGNI] [XIAOLI] [NINI] [LEMO] [TOWNSFOLK] [STYLE]
Scene: outdoors on a warm golden morning: the RESTAURANT on the left, the landed ROCKET standing on the sand on the right, pastel pink sky.
Action: IGNI, XIAOLI, NINI, LEMO and the TOWNSFOLK stand together in a loose circle between the restaurant and the rocket and burst into happy laughter together, as if someone just told a funny joke: they clap, bend over laughing, hold their bellies, lean on each other's shoulders and sway gently in place, without walking around. Their mouths only laugh, never look like talking.
Camera: a still wide shot with a very slow, gentle push-in, then holds completely still for the last second.
Mood: cozy, joyful, warm laughter among friends.
```

### F3 第 100 格聚集片：五島居民聚集（16:9，12 秒）

```text
Horizontal 16:9, 12 seconds, 24fps. Keep the main action in the center of the frame.
[RESTAURANT] [NINI] [LEMO] [XIAOLI] [GEARDAD] [AXIANG] [ELF] [SQUIRREL] [BUNNY] [FISHER] [BELUGA] [LANTERN] [IGNI] [LOLO] [MIS] [STYLE]
Scene: a desert oasis lakeside plaza at a warm golden sunset, pastel pink and orange sky. The RESTAURANT is on the left, its string lights glowing softly; on the right is a calm blue oasis lake with cattails and rounded red rocks.
Action:
0-3s: NINI, LEMO (holding a woven shopping basket of fruit) and XIAOLI stand in the middle of the plaza, waving toward the edges of the frame, welcoming friends.
3-7s: the first wave of friends arrives: GEARDAD and AXIANG walk in from the left waving; ELF flutters in gently with a few soft green leaf sparkles, followed by SQUIRREL and BUNNY hopping along; IGNI steps out of the restaurant door.
7-10s: the second wave arrives: FISHER walks in from the right lifting his straw hat; LOLO and MIS walk in from the right waving; BELUGA and LANTERN pop their heads up out of the lake, and BELUGA blows a small, soft, sparkling water spout.
10-12s: everyone gathers into one happy crowd in front of the glowing restaurant, with BELUGA and LANTERN at the lake edge right next to them, all waving at the camera with big smiles while a few soft pastel paper petals drift down. Hold this final frame steady.
Camera: a slow, smooth wide shot that gently pulls back a little to fit everyone in, then stays still for the last 1.5 seconds.
Mood: warm, joyful, a big heartfelt reunion of friends from five islands. No fireworks flashes.
```

> **F3 做法改版（家長 12-22）**：照 F2 成功的做法，不演進場，改成「Gemini 先畫 14 位聚在一起的起始圖 → Vids 圖片模式只做小動作（揮手、小白鯨小噴水、小精靈翅膀拍動、花瓣飄落），約 5 秒」。
> - 14 位加場景共 16 張參考圖太多，Gemini 分兩次畫：第 1 次放場景與左半邊 8 位（土島 3、金島 2、木島 3），第 2 次在同一張圖上加右半邊 6 位（火島 3、水島 3）。
> - 所有角色都要待在畫面中間 3/4 的寬度裡，播放時左右各會裁掉約 1/8。
> - 上面的 12 秒進場提示詞留著當紀錄，不再使用。
> - **起始圖定稿（12-22）**：Gemini 兩次畫出 14 位，但角色太靠左右兩邊，Gemini 拉遠失敗，改用 ChatGPT 拉遠成功，14 位長相、人數都沒變。拉得太遠、下方空沙地太多，所以再裁掉外圍、放大成 1920×1080，存 `art_inbox/video/ref/f3_start.jpg`。14 位全部在中間 3/4 寬度內。
>   - 之後 Gemini 也拉遠成功（2000×1125，原生解析度，不用放大，角色大小和 ChatGPT 裁切版差不多），**改用 Gemini 版**，覆蓋同一個檔名。

### 生成小提醒

- **F1、F2、F3 角色多**，AI 最容易把長相畫錯。請同時上傳場景原圖和角色原圖（如果 Vids 可以上傳）。
- **F3 畫錯時的退路**（依序試）：
  1. 拿掉小松鼠、小兔子、燈籠魚，剩每島 2 位（11 位）；
  2. 改成「大家已經在餐廳前，一起轉身向鏡頭揮手」，不演進場；
  3. 只留五島代表加萊莫（6 位），也就是上一版的 E4。
- **F1 畫錯時的退路**：拆成 2 支（開幕＋降落 9 秒、伊格尼走出來 5 秒），中間不插對話，連著播。
- 小白鯨、燈籠魚只能在湖裡，不能上岸；噴水要小而溫和，不要整片水花。
- 角色的嘴巴不要像在說話：影片沒有聲音，看起來會很怪。
- 招牌一定要空白；寫了怪字就重做，或讓招牌落在畫面外。

## 5-1. Google Vids 操作重點（2026-12-21 查官方說明）

- 入口：開 `vids.new`（新的空白影片）→ 右側面板點 **Veo**。
- 三種生成方式：
  - **文字**：只貼提示詞；
  - **圖片**：上傳 1 張 JPG／PNG 當起始畫面，讓它動起來；
  - **素材（Ingredients to video）**：最多上傳 **3 張**參考圖＋提示詞，角色最容易一致。**只支援 16:9**。
- 長度可選 3～15 秒；比例 16:9 或 9:16。每天最多生成約 10 支。
- **每支影片用一個獨立的 Vids 專案**：時間軸上只放那一支，下載時才不會混到別的東西。

| 影片 | 建議方式 | 上傳哪 3 張（壓縮檔裡的檔名） |
|---|---|---|
| V4 通用專機（9:16） | **圖片**：用通用飛行圖當起始畫面（素材模式不支援 9:16） | `ref_01_pilot_fly` |
| V3 火島火箭 | 素材 | `ref_01_rocket_fire`、`ref_03_fire_island`、`ref_02_scene_J4_rocket_landed`（火箭外觀） |
| F1 開幕片 | 素材 | `ref_01_scene_J1_front`、`ref_02_scene_J4_rocket_landed`、`ref_06_igni` |
| F2 笑成一團 | 素材 | `ref_01_scene_J4_rocket_landed`、`ref_03_igni`、`ref_06_lemo` |
| F3 聚集片 | 素材 | `ref_01_scene_J6_lake`、`ref_03_lemo`、`ref_14_lolo`；其他角色只靠文字描述，畫錯就用第 5 節的退路 |

- 素材模式如果不能選到 14 秒（F1）或 12 秒（F3），就選最長的；F1 不夠長時照退路拆成 2 支。

## 5-2. 交件總表（12-22，5 支全部審查通過）

| 代號 | 原檔 | 規格 | 備註 |
|---|---|---|---|
| V4 `flight` | `art_inbox/video/flight.mp4` | 1080×1920、30fps、6.08 秒 | 往彩虹方向飛去 |
| V3 `rocket` | `art_inbox/video/rocket.mp4` | **1280×960（4:3）**、30fps、20 秒 | 12-22 換成新版，分段停；舊的 16:9 版改名 `rocket_old_16x9.mp4` 留紀錄，不用 |
| F1 `fn_open` | `art_inbox/video/fn_open.mp4` | 1920×1080、30fps、13.93 秒 | 增補第 3 版，已剪掉結尾白畫面 |
| F2 `fn_laugh` | `art_inbox/video/fn_laugh.mp4`＋`fn_laugh_end.png` | 1920×1080、30fps、3.2 秒 | 剪在笑最開那一格；定格圖轉成 `video/fn_laugh_v1_end.webp` |
| F3 `fn_gather` | `art_inbox/video/fn_gather.mp4` | 1920×1080、30fps、5.07 秒 | 第 1 版；小精靈的橡實帽被 Vids 畫成包頭（重生版變兩個小精靈，不用），家長同意採用 |

- 原檔都有 Vids 加的音軌，實作壓縮時去掉（App 不播影片聲音）。
- 起始圖、參考圖在 `art_inbox/video/ref/`，只是紀錄，不進 App。
- F1、F2、F3 都是 16:9 放進 4:3 劇情框，左右各裁約 1/8；已確認主要角色都在中間 3/4 範圍內。
- **Vids 心得**：
  - 結尾常多出約 1 秒的整片白畫面，一定要剪掉；
  - 「圖片」模式只把圖當參考，第 1 格不會照抄，角色多時，小角色容易被重畫；
  - 角色多時，先用 Gemini（或 ChatGPT）畫好起始圖，Vids 只做小動作，最穩。

## 6. 交件與實作流程

1. **家長**用 Google Vids 依序生成：V4 → V3 → F1 → F2 → F3。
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
      - 可以全螢幕播（V4），也可以放進劇情框播（其他 4 支）；
   3. 依第 1 節接上 5 個時機和預取時機；第 100 格照「每一鏡怎麼演」表修改 `js/finale.js`（鏡 6 改到戶外 J-4、接 F2，再接鏡 2、3）；
   4. 加上 `player.videosSeen`（在 `migrate()` 補預設值）、設定頁的開關、「冒險回憶」重看入口；
   5. `js/video.js` 加入 `SHELL`，影片和 poster **不加**；升 `CACHE` 和 `APP_VERSION`；
   6. 單元測試、E2E 測試（`__cgpNoVideo`）。
5. 建議分兩次上線：
   1. 先上 V4 一支，確認手機（尤其 iPhone）播放順暢；
   2. 第 100 格 3 支等都做好再一起上，避免開幕演出一下有影片、一下沒有。
   - **12-22 實機結果**：V4 已上線（版本 525）。家長用 Android 手機在「🎬 冒險回憶」播放正常。家裡和親友沒有 iPhone，**iPhone 不測**：iPhone 不能播時會在 1.5 秒內自動改演原本的圖，不影響遊戲。家長同意直接做第 2 次上線（V3、F1～F3）。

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
