# 冒險大廳五島插圖重畫：美術提示詞（2026-12-20 家長定案）

> 現在冒險大廳「地圖關卡卡」顯示的 5 張島圖（`images/gold-island.webp`、`images/islands/wood|water|fire|earth.webp`）是 2D 粗線條、高飽和的卡通風，和遊戲裡的霧面黏土 3D 畫風差太多；土島、火島內容也過時（土島畫成化石遺跡、火島畫成礦坑）。
> 家長決定（12-20）：
> - **照遊戲現在的畫風重畫**（霧面黏土質感 3D、柔和光線、留白多）。
> - **內容照現在的劇情**：土島＝火星紅土沙漠＋綠洲餐廳＋前進基地；火島＝火山村莊＋火箭。
> - **不要機器人吉祥物、不要漂浮城堡、不放各島角色**，只畫島的風景。
> - **島名照現在畫在圖上的木牌**（左上角）。
> 壓縮檔 `ref/` 是畫風與內容參考；`old_do_not_copy/` 是現在的舊圖，只看構圖位置（木牌在左上角），**畫風不要照它**。交件請放 `art_inbox/lobby/`，檔名用下面的名字；收齊後先檢查木牌上的字有沒有畫錯，給家長看過再換上。

## 共同規格
- 橫式 **16:9、1600×900**（遊戲裡顯示成 16:9、`object-fit: cover`，四邊可能被裁一點點，重要東西不要貼邊）。
- 完整場景、不是白底；**畫面裡沒有角色、沒有機器人、沒有漂浮城堡**（遠景可以有很小、看不清的小動物或村民剪影，非必要）。
- **畫風**：霧面黏土質感 3D（clay / soft 3D render），圓潤可愛、沒有粗黑描邊，柔和自然的光線，顏色明亮但不刺眼；和附上的遊戲參考圖同一種風格。畫面不要塞滿，主題要一眼看懂。
- **木牌**：左上角一塊圓角木牌（留邊距，不要貼齊邊緣），上面用**繁體中文**寫島名，字要正確、清楚、粗粗圓圓；木牌旁邊可以有一個代表那座島的小裝飾（見各島）。
- 每張附參考圖（見表格「參考圖」欄，在壓縮檔 `ref/`）。

## 各島提示詞

| 檔名 | 島 | 參考圖 | 中文 | English |
|---|---|---|---|---|
| island_gold_v2 | 金島 | `gold_region01`、`gold_region03` | 左上角木牌寫「**金島**」，旁邊一個小金齒輪。一座被藍綠色海水圍繞的小島：沙黃色的小路彎彎曲曲穿過島上，路邊有灰色岩石、草地和椰子樹，一個木頭礦坑入口、一台裝滿金礦的小礦車停在鐵軌上，幾顆大大的金色齒輪和發光的黃色水晶，旁邊一條小瀑布流進海裡。晴天、藍天白雲 | Top-left rounded wooden sign reading "**金島**" (Traditional Chinese), with a small golden gear beside it. A small island surrounded by turquoise sea: a winding sandy path across the island, grey rocks, grass and palm trees along it, a wooden mine entrance, a little minecart full of gold ore on rails, a few big golden gears and glowing yellow crystals, a small waterfall flowing into the sea. Sunny day, blue sky with white clouds |
| island_wood_v2 | 木島 | `wood_region02`、`wood_th_bg` | 左上角木牌寫「**木島**」，旁邊一片小綠葉。一片綠油油的森林島：中間一棵很大的老樹，樹上蓋著一間可愛的小樹屋，一條木板小路彎彎曲曲穿過森林，小溪上有一座木橋，路邊有紅白點點的小蘑菇、小花、圓圓的樹叢。陽光從樹葉間灑下來 | Top-left rounded wooden sign reading "**木島**" (Traditional Chinese), with a small green leaf beside it. A lush forest island: a huge old tree in the middle with a cute little treehouse on it, a winding wooden-plank path through the forest, a wooden bridge over a stream, red-and-white spotted mushrooms, little flowers and round bushes along the path. Sunlight filtering through the leaves |
| island_water_v2 | 水島 | `water_scene03`、`water_open_water` | 左上角木牌寫「**水島**」，旁邊一個小貝殼。清澈的淺藍色海面和海底各半：上半部是海面上的小沙洲和木頭小碼頭，下半部看得到清澈的海底，有彩色珊瑚、海草、小石頭和亮亮的光線，一條淺色的沙路從碼頭延伸進海底的珊瑚洞穴。整體很透亮、很清涼 | Top-left rounded wooden sign reading "**水島**" (Traditional Chinese), with a small seashell beside it. Half above and half below a clear light-blue sea: on top a little sandbar and a small wooden pier on the water; below, a clear seabed with colorful coral, seaweed, pebbles and shimmering light rays, a pale sandy path leading from the pier into an underwater coral cave. Bright, clear and refreshing |
| island_fire_v2 | 火島 | `fire_village_plaza`、`fire_pad_wide` | 左上角木牌寫「**火島**」，旁邊一朵小火焰。一座火山島：後方一座冒著淡淡白煙的可愛火山，山腳下深紫灰色的火山岩上有一個小村莊（白牆、橘紅色屋頂的小房子），村莊中間的廣場有一團溫暖的營火，遠處發射台上立著一枝奶油白色、紅色尖頭的圓胖火箭。岩石縫隙有一點點橘色熔岩發光，黃昏暖色的天空 | Top-left rounded wooden sign reading "**火島**" (Traditional Chinese), with a small flame beside it. A volcanic island: a cute volcano with soft white smoke in the back, a small village on dark purple-grey volcanic rock at its foot (little white-walled houses with orange-red roofs), a warm bonfire in the village plaza, and far away a chubby cream-white rocket with a red nose standing on a launch pad. A little glowing orange lava in the rock cracks, warm sunset sky |
| island_earth_v2 | 土島 | `earth_finale_lake`、`earth_scene03`、`earth_base_habitat` | 左上角木牌寫「**土島**」，旁邊一顆小仙人掌。火星的紅土沙漠：近處是橘紅色的沙丘和一條石板小路，中間是一片藍藍的綠洲湖，湖邊有椰子樹，湖旁一間圓圓的陶土綠洲餐廳（長滿青草的屋頂、門口掛著彩色三角旗），遠處沙丘上一座白色和橘色的圓頂前進基地，天空是淡粉紫色，有幾朵白雲 | Top-left rounded wooden sign reading "**土島**" (Traditional Chinese), with a small cactus beside it. A red Martian desert: orange-red sand dunes and a stone-slab path in front, a blue oasis lake with palm trees in the middle, a round terracotta oasis restaurant beside the lake (grassy roof, colorful bunting over the door), and a white-and-orange domed forward base on a far dune, pale pink-purple sky with a few white clouds |

## 交件清單（5 張）
| 檔名 | 用在 | 取代 |
|---|---|---|
| island_gold_v2 | 冒險大廳（金島） | `images/gold-island.webp` |
| island_wood_v2 | 冒險大廳（木島） | `images/islands/wood.webp` |
| island_water_v2 | 冒險大廳（水島） | `images/islands/water.webp` |
| island_fire_v2 | 冒險大廳（火島） | `images/islands/fire.webp` |
| island_earth_v2 | 冒險大廳（土島） | `images/islands/earth.webp` |

## 給工作對話（交件、家長看過之後才做）
- 轉 1200×675 webp，**用新檔名** `images/islands/<島>_v2.webp`（圖片快取不跟版本走，換新檔名才會立刻生效）；改 `js/app.js` 的 `ISLANDS` 五個 `webp`／`jpg` 路徑，`alt` 照新內容改（例：土島「火星紅土沙漠、綠洲餐廳與前進基地」）。
- 快取：金島那張照舊放 `sw.js` 的 `SHELL`（換成新檔名）；木、水、火、土不放 `SHELL`（照 CLAUDE.md）。
- 舊圖檔留著不刪也可以，確認新圖上線後再清。
