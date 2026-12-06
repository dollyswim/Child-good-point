# 土島地圖需求（給 Codex，2026-12-06）

> 比照火島 `docs/fire/CODEX_FIRE_MAP_BRIEF.md`：4 張各自獨立的場景，App 一次顯示一張，走到邊界淡出淡入換圖。
> 故事依據：家長原稿 `docs/earth/EARTH_PLAN_V0.2.md`、分鏡草稿 `docs/earth/EARTH_STORYBOARD_DRAFT.md`、開發計畫 `docs/earth/EARTH_ISLAND_PLAN.md`、前進基地 `docs/earth/EARTH_BASE_SPEC.md`。有疑問或規格衝突先回報家長，不要自己改。

## 給 Codex：這次先做什麼
1. **只做第 A 節**：4 張草圖、4 張標號檢視圖、座標 JSON。家長確認前**不要**畫正式地圖。
2. 草圖確認後，第 B 節一次畫一張（S1 → S2 → S3 → S4），每張交給 Claude 驗收才做下一張。
3. 交件直接傳圖（PNG），Claude 負責縮圖、壓縮、換進 App。

## 共用風格（每張貼在提示詞最前面）
```
Bright cute 2.5D clay-toy style children's mobile game art, rounded chunky friendly shapes, warm sunny lighting,
an earth island of red-orange desert, ochre sandstone canyons, green oases and cozy earthen towns,
with rocks, caves, fossils, ancient ruins and sparkling ore as landmarks along the way,
soft lavender-tinted sky, friendly and safe-looking for young children, matching the existing gold, forest, water and fire islands in the same series,
no text, no letters, no numbers, no watermark, no UI
```
中文：明亮可愛的 2.5D 黏土玩具風兒童手機遊戲美術，圓潤厚實友善的造型，溫暖的陽光；土島：橘紅色荒漠、土黃色砂岩峽谷、綠洲、溫馨的土造小鎮；沿路有岩石、洞穴、化石、遺跡、亮晶晶的礦石當地標；天空帶淡紫色；對幼兒友善、看起來安全；和同系列金島、木島、水島、火島一致；不要任何文字、字母、數字、浮水印、介面。

**三個原則一定要守**
1. **和火島明顯不同**：用橘紅、土黃、沙色、淡紫色天空；**不畫黑色火山岩、岩漿、火焰、火山**。
2. **乍看像火星**（S1 最明顯）：伊格尼以為降落在火星，所以 S1 要有紅色荒漠、圓頂岩丘的「外星感」；但 S1 角落已經有一點點綠色小植物、遠方小屋炊煙這類「其實有人住」的小提示（給大孩子猜）。
3. **越往後越熱鬧**：S1 荒涼紅土 → S2 有學院建築與跑道 → S3 綠洲小鎮、商店、居民 → S4 美食小鎮、餐廳林立。

## A. 全島草圖與座標（先交）
### 要交的東西
1. 4 張草圖 `earth_scene01_draft.png`～`earth_scene04_draft.png`（各 1080×1350，低細節即可）。
2. 4 張標格號的檢視圖（格號、每格 70×50 平坦區、NPC 站位框、安全區框；這些標記**不能**出現在正式圖）。
3. 座標 JSON `earth_island_coordinates_0_100.json`（格式同火島，場景內座標）：
```json
{
  "schemaVersion": "earth-1.0",
  "coordinateSystem": { "origin": "top-left", "xDirection": "right", "yDirection": "down", "unit": "px", "sceneWidth": 1080, "sceneHeight": 1350 },
  "scenes": [
    { "sceneId": "earth-01", "file": "earth_scene01.png", "name": "紅土荒漠", "from": 0, "to": 15 },
    { "sceneId": "earth-02", "file": "earth_scene02.png", "name": "砂岩峽谷", "from": 16, "to": 45 },
    { "sceneId": "earth-03", "file": "earth_scene03.png", "name": "綠洲生活小鎮", "from": 46, "to": 75 },
    { "sceneId": "earth-04", "file": "earth_scene04.png", "name": "美食小鎮", "from": 76, "to": 100 }
  ],
  "tiles": [ { "tile": 0, "id": "earth-01-start", "sceneId": "earth-01", "x": 540, "y": 1240 } ],
  "npcSpots": [ { "npc": "base", "tile": 0, "sceneId": "earth-01", "x": 0, "y": 0, "w": 360, "h": 300 } ],
  "safeZones": [ { "sceneId": "all", "x": 0, "y": 1130, "w": 180, "h": 220 }, { "sceneId": "all", "x": 1000, "y": 1170, "w": 80, "h": 180 } ]
}
```
（數字只是格式範例。tiles 要有 0～100 共 101 筆；格子 ID：`earth-01-start`、`earth-01-001`～`015`、`earth-02-016`～`045`、`earth-03-046`～`075`、`earth-04-076`～`100`。）

### 路線與格距（同前四島）
- 一條清楚的主路：S1 紅土車轍小路、S2 砂岩石階與峽谷棧道、S3 綠洲小鎮石板路、S4 美食街磚路；路面寬約 110～140px，和周圍明顯分開。
- 相鄰格中心距離 **64～76px**；不同彎段之間至少約 140px，避免看起來能抄捷徑。
- S1 只有 16 格，路可以寬鬆、留大片空地給前進基地；S2、S3 各 30 格，請用較多彎段排滿。
- 每格中心周圍約 **70×50 平坦**，上方約 **70px 不放高物件**。
- **安全區**：左下 180×220（商店按鈕）、右下 80×180（縮放按鈕）不放主路與重要物件。

### NPC 與劇情站位（留平坦空地，不要畫角色）
| 角色／物件 | 旁邊的格 | 空地大小 | 備註 |
|---|---|---|---|
| 降落的火箭＋前進基地空地 | 0（S1） | 360×300 | 起點旁一大片平坦紅土空地；**火箭和基地設施都不要畫**（App 疊上去：基地完成後永久留在地圖上） |
| 遠方岩石（尼尼探頭處） | 0～3 附近（S1） | 120×120 | 空地遠側一塊大圓岩，後面可以躲一個小角色 |
| 飛行學院保養廠 | 20（S2） | 240×200 | 有大門的機棚建築，門口空地 |
| 高原跑道 | 30～40 附近（S2） | 寬 300 以上的長條 | 峽谷上方高原的一條跑道，旁邊小塔台；跑道不壓到格子 |
| 學院大門 | 45（S2） | 200×180 | S2 的出口，拱形大門 |
| 土島超市 | 50、55（S3） | 300×220 | 一棟可愛的土造超市，正門對著主路（店內是劇情視窗，不用畫室內） |
| 居民生活區 | 65（S3） | 240×180 | 小房子、晾衣繩、萊莫家門口 |
| 小莉的料理教室 | 78（S4） | 260×200 | 有大窗戶和煙囪的小廚房屋 |
| 小型專機停機坪 | 97 附近（S4） | 240×160 | 四島之旅專機起降，畫空的停機坪就好，不畫飛機 |
| 半地下覆土小屋餐廳 | 95、100（S4） | 360×300 | S4 最上方；屋頂長草的半地下土屋，門口有空地放桌椅（之後 App 疊上招牌） |

### 沿路地標（土島元素：岩石、洞穴、化石、遺跡、礦石）
分散在路旁當裝飾，**不壓在格子上**：
- S1：沙丘裡露出一截恐龍化石骨頭、圓頂紅岩丘、幾株小仙人掌。
- S2：峽谷河流與小瀑布、岩壁上的洞穴口、亮晶晶的礦石脈。
- S3：綠洲水池與棕櫚樹、半埋在沙裡的古老石柱遺跡（和火島石門同一種花紋的石頭，留伏筆即可，不要畫門）。
- S4：菜園、果樹、市集小攤、小水車。

### 🌪️ 沙塵暴危險格（停在這格會被沙塵暴逼退 2 格；格號是草案，家長可改）
路面上畫一小片「被風吹過來的沙堆、風捲沙紋」，格子本身仍平坦、看得出是主路；前後兩格是安全的一般路面。
| 格 | 場景 | 畫面 |
|---|---|---|
| 9 | S1 | 紅土路面上的風捲沙紋、旁邊小風滾草 |
| 25 | S2 | 峽谷風口，沙從岩縫吹到棧道上 |
| 36 | S2 | 高原邊緣的沙丘被吹過路面 |
| 60 | S3 | 綠洲外圍的沙丘邊，沙流過石板路 |
| 86 | S4 | 小鎮外圍的空地，風把沙吹到磚路上 |

## B. 正式場景地圖（草圖確認後一次一張）
每張 1080×1350、PNG。**不畫格子、角色、文字、介面、寶箱、事件圖示、火箭、基地設施。** 交件附該場景最終座標 JSON 與標號檢視圖。英文提示詞給 Codex，中文是對照。

### S1 紅土荒漠（0～15）：像火星的荒漠
`Vertical 1080x1350 game map background, Earth Island "Red Dust Desert". Fixed isometric 2.5D view. A wide red-orange desert that looks a bit like Mars: rounded red rock domes, soft red sand dunes with wind ripples, a few small round cacti, a dinosaur fossil bone half-buried in a dune beside the path. Near the bottom start, a large flat open area of packed red earth beside the path (empty, for a landed rocket and a small base). A big round boulder on the far side of that open area. A winding red dirt track with tire marks climbs upward toward sandstone cliffs at the top. Subtle hints that people live here: a tiny patch of green sprouts and a faint chimney smoke from a far-away cottage on the horizon. Soft lavender-tinted sky. No volcanoes, no lava, no black rocks.`

中文：紅土荒漠，固定 2.5D 等角視角。看起來有點像火星的橘紅色荒漠：圓頂紅岩丘、有風紋的紅沙丘、幾株圓圓的小仙人掌、路旁沙丘裡半埋著一截恐龍化石骨頭。下方起點旁一大片平坦的紅土空地（空著，之後放火箭和基地）；空地遠側一塊大圓岩。一條有車轍的紅土小路往上，通到上方的砂岩峭壁。「其實有人住」的小提示：一小片綠色嫩芽、地平線遠方小屋的一縷炊煙。天空帶淡紫色。不要火山、岩漿、黑色岩石。

### S2 砂岩峽谷（16～45）：飛行學院
`Vertical 1080x1350 game map background, Earth Island "Sandstone Canyon and Flight Academy". Fixed isometric 2.5D view. Layered ochre and orange sandstone canyon walls with soft stripes, a turquoise river with a small waterfall in the canyon, cave openings in the cliffs, sparkling ore veins in the rock. A stone stairway and wooden plank walkways climb up to a high plateau with a long runway, a small control tower and windsock, and a cute flight academy hangar with a big door. At the top exit a big arched academy gate. Paths stay on solid ground and bridges.`

中文：砂岩峽谷與飛行學院。土黃、橘色分層條紋的砂岩峽谷壁；峽谷裡藍綠色的河和小瀑布；岩壁上有洞穴口、亮晶晶的礦石脈。石階和木棧道往上爬到高原：一條長跑道、小塔台和風向袋、可愛的學院機棚（大門）。最上方出口是學院的拱形大門。路都在堅固的地面和橋上。

### S3 綠洲生活小鎮（46～75）：超市、居民
`Vertical 1080x1350 game map background, Earth Island "Oasis Town". Fixed isometric 2.5D view. A green oasis with a clear pond and palm trees, cozy rounded adobe houses with flat roofs, laundry lines and flower pots, a cute adobe supermarket with a big front entrance facing the path, small shaded market stalls, and a few ancient stone pillars half-buried in sand at the edge of town (carved with old patterns). Sand dunes around the outskirts. A friendly stone-paved path winds through the town.`

中文：綠洲生活小鎮。清澈水池和棕櫚樹的綠洲；圓潤的平頂土造房子、晾衣繩、花盆；一棟可愛的土造超市，大門正對主路；有遮陽的小攤；小鎮邊緣幾根半埋在沙裡、刻著古老花紋的石柱遺跡。外圍是沙丘。友善的石板路穿過小鎮。

### S4 美食小鎮（76～100）：料理教室、餐廳
`Vertical 1080x1350 game map background, Earth Island "Food Town". Fixed isometric 2.5D view. A lively farm town: vegetable gardens with carrots, potatoes and tomatoes, fruit trees, a small water wheel, colorful market stalls, a cozy cooking-class cottage with big windows and a chimney, a small empty airstrip pad on one side, and at the very top a charming half-underground earth-sheltered restaurant with grass growing on its roof and a wide open front yard for tables. A warm brick path winds up to the restaurant.`

中文：美食小鎮。熱鬧的農村小鎮：種紅蘿蔔、馬鈴薯、番茄的菜園、果樹、小水車、彩色市集攤位、有大窗戶和煙囪的料理教室小屋；一側有空的小型停機坪；最上方是迷人的半地下覆土小屋餐廳，屋頂長草，門口有寬敞的前院可以放桌子。溫暖的磚路一路往上通到餐廳。
