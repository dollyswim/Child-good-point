# 土島飛行學院・訓練一（飛機保養）美術提示詞（第 20 格；2026-12-08）

> 分鏡：`docs/earth/EARTH_STORYBOARD_DRAFT.md` 4-2；程式：`js/academy.js` 的 `maintenance()`。
> 家長 12-08 決定：**全部換成正式圖**，做法和超市一樣：背景只畫空的保養廠，飛機、工具、泥點、儀表另外一張一張畫，由程式疊上去；檢查清單、提示文字、指針由程式畫（圖上不要有任何字）。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。生好傳給我審查，我只去除與外框相連的白底再接上遊戲（背景、木板是滿版，不去背）。
2. **先生教練機**（它決定所有熱點的位置），通過後再生背景；工具 5 張請在**同一個對話**連續生，第 2 張起附第 1 張成品，說 `same style and scale as the attached image`。
3. 阿翔教官、尼尼不用重畫，沿用現有圖。
4. 畫風和超市一致（土島同一套）：第 1 張可以附一張超市商品圖（例如 `item_milk`），說 `same art style as the attached image`。

## 共用風格（物品類，每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, centered, single object, no text, no letters, no numbers, no logos, plain white background
```

---

## 一、教練機（1 張）`maint_plane`
橫式 16:9（例如 1600×900），飛機佔滿寬度、上下留一點白邊。**正側面**（機頭朝右），方便程式對準螺旋槳、輪胎、油量窗、活動片。
```
(共用風格) + A small cute single-propeller training airplane, PURE SIDE VIEW PROFILE, nose pointing to the RIGHT, standing on the ground. Bright sunny-yellow body, red-orange tail fin, teal stripes on the wing, a clear bubble cockpit canopy with NO people inside. Clearly visible parts: one two-blade propeller with a round nose cone at the front; one big main landing wheel under the front and one small tail wheel at the back; a low wing with a clearly separated hinged flap (aileron) at its back edge; a tail with a clearly separated hinged rudder and elevator; a small round fuel-check window (porthole) on the side of the body just in front of the wing. Clean and shiny (no mud, no scratches). No text, no numbers, no letters, no registration marks. Wide 16:9, plain white background.
```
中文：可愛的單螺旋槳教練機，正側面、機頭朝右、停在地上。黃色機身、紅橙色尾翼、機翼青綠色條紋、透明座艙（**沒有人**）。要看得清楚：機頭的雙葉螺旋槳、前面一個大輪子＋尾巴小輪子、機翼後緣分開的活動片、尾翼分開的方向舵和升降舵、機翼前方機身上一個小圓油量窗。乾乾淨淨（泥點、刮痕由程式疊上去）。**機身不要有字、數字、編號**。

> 如果畫成斜角：補 `IMPORTANT: exact side view, like a profile drawing, no 3/4 angle.`

---

## 二、保養廠背景（1 張）`maint_bg`
橫式 4:3（例如 1440×1080），**不要飛機、不要人物、不要工具、不要文字**。中間的地板要空出來停飛機。
```
Cute 3D clay-toy style game background, soft rounded chunky shapes, gentle glossy highlights, soft warm lighting, children's mobile game. Interior of a small friendly airplane maintenance hangar at a flight school on a red desert plateau, seen from the front at eye level, slightly elevated. Warm terracotta and sand-colored walls, curved metal roof beams, a big open hangar door at the back showing blue sky, red rock mesas and a runway outside, one small side window on the left wall. A wide EMPTY smooth concrete floor in the middle and front for parking a small plane, with ONE straight yellow dashed safety line painted on the floor across the front of the scene. A few cute details near the edges only: a fire extinguisher, a small stack of tires, an oil can on a shelf. The center of the floor must stay completely empty. Horizontal 4:3. No airplane, no people, no tools on the floor, no text, no letters, no numbers, no signs with words.
```
中文：沙漠高原飛行學院的小保養廠，正面略高的視角。紅土色、沙色牆，弧形鐵屋樑，後面大機棚門看得到藍天、紅岩台地、跑道；左牆一扇小窗（尼尼看到窗外飛機）。**中間和前面的地板全空**（停飛機用），前方地上一條**黃色虛線安全線**（螺旋槳那一步「站在黃線外」）。邊角可以有滅火器、一疊輪胎、架上的油罐。

> 地板被畫上飛機或東西：補 `IMPORTANT: the floor in the middle is completely empty.`

---

## 三、工具 6 樣（1:1，單一個）`tool_*`
程式會用工具圖本身做**影子**（塗黑變淡），所以 6 樣的**外形要差很多**、輪廓清楚，不要有底座。每張加 `no cast shadow`。

> 2026-12-08 家長：先問「真實的飛機保養工具長這樣嗎？」→ 對照真實的小飛機飛行前檢查後，改成**真實版 6 樣**：貼片 → 鋁箔修補膠帶（真的有，俗稱 speed tape）、手壓打氣筒 → 附壓力表的打氣機（真實是先量胎壓再補氣）、望遠鏡 → 手電筒（真實是走近用眼睛看、手電筒照；「不要站在螺旋槳範圍、當它隨時會轉」的觀念保留）、第 4 步加油尺（真實會用油尺量油量）。抹布、扳手保留（扳手忘在飛機上在航空業是很嚴重的事，保養廠真的用影子板清點工具）。

| 檔名 | 主體（英文，接在共用風格後面） | 中文 | 狀態 |
|---|---|---|---|
| `tool_rag` | `one folded light-blue cleaning cloth with a soft fabric texture and one corner flapping out` | 抹布 | ✅ 定案 |
| `tool_tape` | `one roll of shiny silver aluminum repair tape, seen at a slight angle so the round hole in the middle is clearly visible, a short strip of tape peeled loose from the roll` | 鋁箔修補膠帶（銀色一捲，中間有洞） | ✅ 定案 |
| `tool_inflator` | `one small yellow portable tire air inflator with a big round pressure gauge on its front (no numbers), a carry handle on top and a short black air hose with a metal nozzle` | 附壓力表的打氣機（黃色、圓壓力表、短軟管） | ✅ 定案 |
| `tool_flashlight` | `one chunky blue handheld flashlight lying diagonally, a wide round lens at the front with a soft glow, a rubber grip and a wrist loop` | 手電筒（藍色、粗粗的、斜放） | ✅ 定案 |
| `tool_dipstick` | `one long thin metal oil dipstick with a round red pull ring handle at the top, the lower part of the stick has three colored bands: red at the bottom, green in the middle, red at the top, lying diagonally, no numbers, no text` | 油尺（細長金屬棒、紅色拉環、下半段紅綠紅色帶） | ✅ 定案 |
| `tool_wrench` | `one silver adjustable wrench with an orange rubber grip, lying diagonally` | 扳手 | ✅ 定案 |

## 四、小物件 3 張（1:1）
| 檔名 | 主體（英文，接在共用風格後面） | 用途 |
|---|---|---|
| `maint_mud` | `one small splat of brown mud, flat, seen from the front, like a sticker` | 第 1 步：飛機上的泥點（程式疊 3 個，大小、角度不同） |
| `gauge_tire` | `one round pressure gauge dial seen from the front, chrome rim, white face with a thick colored arc band: red on the left part, a wide green zone on the upper right, a small red part at the far right end, NO needle, no numbers, no text` | 第 2 步：打氣時放大的壓力表（指針程式畫、會轉） |
| `maint_board` | `a wide flat wooden tool pegboard panel seen straight from the front, warm brown wood with evenly spaced small round holes, a simple darker wooden frame, completely EMPTY with no tools and no hooks. Wide 16:9` | 工具影子板的底板（滿版不去背；程式在上面畫 5 個工具影子） |

> 第 4 步油量用油尺的色帶看（程式畫油的高度），不另外畫油量表（12-08 改）。檢查清單、壓力表的指針、「手上拿著」的提示、熱點光圈都由程式畫。刮痕、補好的貼片用程式畫（貼片直接疊 `tool_patch`）。

---

## 生圖順序建議
1. 先生**教練機**，傳給我確認是正側面、各部位分得清楚、沒有字。
2. 再生**背景**（附教練機成品，說 `same art style as the attached image`），確認中間地板是空的、有黃線。
3. **工具 6 樣**（同一個對話）。
4. 小物件 3 張最後。

合計：教練機 1＋背景 1＋工具 6＋小物件 3＝**11 張**。

## 審查紀錄
### 2026-12-08 教練機 ✅
- 第一版有一大片地上影子；家長重產沒有影子的版本，只去除與外框相連的白底（門檻 226），座艙玻璃保留。1200×581 透明 `maint_plane.webp`。
- 圓窗在機翼後面靠尾巴（不是提示詞說的機翼前面），當油量窗用。

### 2026-12-08 保養廠背景 ✅ 用 A 版
- 家長產了 2 版，選 A（窗戶大，尼尼看窗外飛機那段可以讓小飛機從窗外飛過）。滿版不去背，縮成 1440×1080 `maint_bg.webp`。

### 2026-12-08 工具第一批
- ✅ 扳手：與外框相連的白去掉；家長同意特例，被圍住的純白（握把小洞、螺絲後面透出的白）也去掉。640px 透明 webp。
- ✅ 抹布：保留。
- 貼片：和抹布都是「軟軟、有縫線的布」，太像 → 家長改成真實版工具（見第三節），貼片、打氣筒、望遠鏡改產膠帶、打氣機、手電筒，另加油尺。

> 定案的圖先存在 `images/earth/academy/`（程式還沒用到；不放 SHELL）。接進遊戲時台詞、提示也要跟著改：貼片 → 膠帶、打氣筒 → 打氣機、望遠鏡 → 手電筒，第 4 步「點油量窗」→「拿油尺量油量」。

### 2026-12-08 工具第二批 ✅（6 樣到齊）
- 膠帶、打氣機、手電筒、油尺：與外框相連的白去掉；照家長同意的特例，被圍住的純白也去掉（油尺拉環中間、膠帶中間的洞看出去的白、打氣機提把下的空隙、手電筒手腕帶圍起來的圈；後兩個第一次漏掉，家長發現後補去掉）。打氣機壓力表的白色錶面是工具本身的顏色，保留。640px 透明 webp，存 `images/earth/academy/`。
- 6 樣影子外形都分得出來（抹布一團、膠帶圓環、打氣機方盒加提把、手電筒加手腕帶、油尺細長加圓環、扳手）。油尺比較細，在影子板上色帶很小；第 4 步看油量時程式會放大顯示油尺。

### 2026-12-08 小物件
- ✅ `gauge_tire`：紅—綠—紅色帶、沒有指針、沒有數字，下面有銅色接頭。只去除與外框相連的白底；白色錶面是錶本身，保留。640px 透明 webp。
- ✅ `maint_board`：空的洞洞木板、木框，16:9。滿版不去背，縮成 1600×900。
- 📦 `gauge_fuel`：家長也產了油量表（米黃錶面、紅綠色帶、油滴圖示、沒有指針）。12-08 已改成用油尺看油量，先存起來備用（例如飛機上油量窗的放大畫面），去背同上。
- ✅ `maint_mud`：咖啡色泥巴、周圍有小泥滴，疊在黃色機身上很清楚（原色就夠，不用調暗）。只去除與外框相連的白底，640px 透明 webp。
- **11 張全部到齊**（另有備用油量表），接著接進訓練一。
