# 冒險大廳五島插圖重畫：美術提示詞（第 2 版＋漂浮城堡，2026-12-20 孩子回饋）

> 現在冒險大廳「地圖關卡卡」顯示的 5 張島圖（`images/gold-island.webp`、`images/islands/wood|water|fire|earth.webp`）是 2D 粗線條卡通風，和遊戲裡的黏土 3D 畫風差太多；土島、火島內容也過時（土島畫成化石遺跡、火島畫成礦坑）。
>
> **第 1 版**（家長 12-20）：黏土 3D、只畫風景、不放吉祥物和角色。試畫出來**色調偏灰暗、畫面太空**。
>
> **第 2 版**（孩子回饋 12-20，取代第 1 版）：
> - **參考舊圖的豐富度**：東西多、熱鬧、每個角落都有可以看的小東西（構圖、元素數量照舊圖；**畫風**照遊戲的黏土 3D）。
> - **要有機器人吉祥物**（照 `mascot.webp`）和**這座島的導遊角色**（照各島參考圖）。
> - **顏色更亮、更飽和、更豐富**：晴朗、陽光充足，不要灰灰霧霧的。
> - 內容照現在的劇情：土島＝火星紅土沙漠＋綠洲餐廳＋前進基地；火島＝火山村莊＋火箭。
> - 島名照舊畫在左上角木牌。
> - **土島要比其他島更豐富**（孩子 12-20 追加）：加綠洲小鎮、超市、小動物客人、飛行學院機庫和黃色飛機、火箭、沙漠玫瑰石。
> - **要畫漂浮城堡**（孩子 12-20 追加）：照 `float-castle.webp`，五張都在右上角天空。
>
> 壓縮檔：`ref_style/` 遊戲場景（畫風、內容）；`ref_old/` 現在的舊圖（**只看構圖和豐富度，畫風不要照它**）；`ref_char/` 吉祥物、漂浮城堡和 5 位導遊。交件請放 `art_inbox/lobby/`，檔名用下面的名字；收齊後先檢查木牌上的字有沒有畫錯，給家長看過再換上。

## 共同規格
- 橫式 **16:9、1600×900**（遊戲裡顯示成 16:9、`object-fit: cover`，四邊可能被裁一點點，重要東西不要貼邊）。
- **構圖**（五張一致，和舊圖一樣）：
  - 左上角：圓角木牌寫島名（留邊距）。
  - **左下前景：機器人吉祥物**，站著揮手打招呼，大約佔畫面高度的 1/3。
  - **吉祥物右邊（中下）：這座島的導遊**，和吉祥物站在一起、開心地看向鏡頭；身高比例照角色本身（例如漁夫爺爺是大人，比吉祥物高；尼尼、洛洛比較小）。
  - **右上角天空：漂浮城堡**，小小的（大約畫面寬度的 1/8～1/6），照 `ref_char/float_castle`：一塊長滿青草、垂著藤蔓的浮空岩石，上面一座白牆、紅色尖屋頂、插黃旗子的小城堡，旁邊飄著白雲；不要擋到木牌。
  - 中景到遠景：島上的代表景物，越遠越小，畫面滿而不亂。
- **畫風**：霧面黏土質感 3D（clay / soft 3D render），圓潤可愛、沒有粗黑描邊；和 `ref_style/` 的遊戲圖同一種風格。
- **顏色與光線**：**明亮、飽和、色彩豐富**，晴朗的大太陽或溫暖的光，有清楚的高光和彩色陰影；**不要灰暗、不要霧濛濛、不要褪色感**（bright, vibrant, saturated, cheerful, high-key lighting, no grey haze, no muted colors）。
- **木牌**：左上角圓角木牌，**繁體中文**寫島名，字要正確、清楚、粗粗圓圓；旁邊一個代表那座島的小裝飾。
- **角色要照參考圖畫**：機器人吉祥物照 `ref_char/mascot`（白色機身、貓耳、黑色臉螢幕、藍色發光眼睛、頭上黃色燈泡天線、胸口藍色圓燈、棕色背包）；導遊照各島的 `ref_char/` 圖，造型、顏色、衣服不要改。

## 各島提示詞

| 檔名 | 島 | 導遊 | 參考圖 | 中文 | English |
|---|---|---|---|---|---|
| island_gold_v3 | 金島 | 齒輪叔叔 `technician2` | `gold_region01`、`gold_region03`、`old_gold` | 左上角木牌寫「**金島**」，旁邊一個小金齒輪。陽光燦爛的海島：近處是金色沙灘和清澈的藍綠色海水，一個打開的寶箱裝滿金幣；**左下是機器人吉祥物揮手，旁邊是齒輪叔叔**（照參考圖）比讚。中景一條沙黃色小路穿過草地和灰色岩石，木頭礦坑入口、裝滿金礦的小礦車在鐵軌上，幾顆大大的金色齒輪在轉，閃閃發光的黃色水晶，一座拱形石橋；遠處一間冒煙的齒輪小屋、椰子樹、小瀑布流進海裡，天上有海鷗和白雲，**右上角天空飄著漂浮城堡** | Top-left rounded wooden sign reading "**金島**" (Traditional Chinese) with a small golden gear. A sunny island: golden beach and clear turquoise water in front, an open treasure chest full of gold coins; **bottom-left the robot mascot waving, with Uncle Gear the technician beside it** (follow the reference) giving a thumbs-up. Midground a sandy path through grass and grey rocks, a wooden mine entrance, a minecart full of gold ore on rails, big turning golden gears, sparkling yellow crystals, an arched stone bridge; far away a little gear house with a smoking chimney, palm trees, a small waterfall into the sea, seagulls and white clouds, **the floating castle in the top-right sky** |
| island_wood_v3 | 木島 | 森林小精靈 `elf` | `wood_region02`、`wood_th_bg`、`old_wood` | 左上角木牌寫「**木島**」，旁邊一片小綠葉。翠綠明亮的森林：**左下是機器人吉祥物揮手，旁邊飄著森林小精靈**（照參考圖，淡綠色光暈）。中間一棵超大的老樹，樹上有好幾層可愛的樹屋、吊橋和繩梯、掛著小燈籠，一條小瀑布從岩石流下來變成小溪，溪上有木橋和墊腳石；路邊紅白點點的蘑菇、五顏六色的小花，松鼠、小兔子、小鹿、狐狸、貓頭鷹躲在各處；陽光從樹葉間灑下金色光線，**右上角天空飄著漂浮城堡** | Top-left rounded wooden sign reading "**木島**" (Traditional Chinese) with a small green leaf. A bright, lush forest: **bottom-left the robot mascot waving, with the little forest elf floating beside it** (follow the reference, soft green glow). In the middle a giant old tree with several cute treehouses, rope bridges and ladders, little lanterns; a small waterfall over rocks becoming a stream with a wooden bridge and stepping stones; red-and-white mushrooms and colorful flowers along the path; a squirrel, bunny, fawn, fox and owl hiding around; golden sunbeams through the leaves, **the floating castle in the top-right sky** |
| island_water_v3 | 水島 | 漁夫爺爺 `fisherman` | `water_scene03`、`water_open_water`、`old_water` | 左上角木牌寫「**水島**」，旁邊一個小貝殼。晶瑩剔透的海島：**左下岩石上是機器人吉祥物揮手，旁邊是漁夫爺爺**（照參考圖）拿著釣竿。中景是清澈見底的淺藍色海水，木頭小碼頭和一艘小木船，水裡看得到彩色珊瑚、海星、熱帶魚，一隻小白鯨從水面探出頭；遠處一座長滿綠樹的小島，有大瀑布和彩虹、一間茅草屋，到處飄著透明泡泡，藍天白雲、陽光閃閃，**右上角天空飄著漂浮城堡** | Top-left rounded wooden sign reading "**水島**" (Traditional Chinese) with a small seashell. A sparkling sea island: **bottom-left the robot mascot waving on a rock, with Grandpa Fisherman beside it** (follow the reference) holding a fishing rod. Midground crystal-clear light-blue water, a small wooden pier and a little wooden boat, colorful coral, starfish and tropical fish visible underwater, a little beluga peeking out of the water; far away a green island with a big waterfall and a rainbow, a thatched hut, transparent bubbles floating everywhere, blue sky, glittering sunlight, **the floating castle in the top-right sky** |
| island_fire_v3 | 火島 | 洛洛 `lolo_happy` | `fire_village_plaza`、`fire_pad_wide`、`old_fire` | 左上角木牌寫「**火島**」，旁邊一朵小火焰。熱鬧溫暖的火山島：**左下是機器人吉祥物揮手，旁邊是洛洛**（照參考圖）開心地跳起來。中景一個小村莊（白牆、橘紅色屋頂的小房子），村莊廣場有溫暖的營火和長椅，石板小路、亮著的小燈籠；右邊發射台上立著一枝奶油白色、紅色尖頭的圓胖火箭；後方一座可愛的大火山冒著白煙，山坡上有發亮的橘色熔岩小瀑布，岩石縫裡一點點熔岩光，小小的火焰精靈在跳；暖橘、金黃的明亮天空，**右上角天空飄著漂浮城堡** | Top-left rounded wooden sign reading "**火島**" (Traditional Chinese) with a small flame. A lively, warm volcanic island: **bottom-left the robot mascot waving, with Lolo beside it** (follow the reference) jumping happily. Midground a little village (white-walled houses with orange-red roofs), a warm bonfire and benches in the plaza, a stone path and glowing little lanterns; on the right a chubby cream-white rocket with a red nose on a launch pad; behind, a big cute volcano puffing white smoke, small glowing orange lava falls on its slopes, a bit of lava light in rock cracks, tiny flame spirits hopping; bright warm orange and golden sky, **the floating castle in the top-right sky** |
| island_earth_v3 | 土島 | 尼尼 `nini_happy` | `earth_finale_lake`、`earth_scene03`、`earth_base_habitat`、`earth_caravan`、`earth_rocket`、`earth_resto_land`、`earth_plane`、`earth_guests`、`old_earth` | 左上角木牌寫「**土島**」，旁邊一顆小仙人掌。陽光明亮、熱熱鬧鬧的火星綠洲小鎮（**孩子 12-20：要比其他島更豐富**）：**左下是機器人吉祥物揮手，旁邊是尼尼**（照參考圖，戴護目鏡、藍綠色領巾）張開手歡迎。**近景**：橘紅色沙丘和石板小路，開著粉紅小花的仙人掌、亮晶晶的粉紅色沙漠玫瑰石、一個小木牌路標。**中景左**：一片藍藍的綠洲湖，湖邊椰子樹和蘆葦，湖旁一間圓圓的陶土綠洲餐廳（長滿青草和小花的屋頂、門口掛彩色三角旗和小燈串、向日葵盆栽、門口一張小桌子擺著冒熱氣的料理），**幾位小動物客人**（犰狳、狐獴、土撥鼠、小烏龜，照參考圖，小小的）排隊或坐在戶外桌邊。**中景右**：一排方方的陶土小房子組成的小鎮，有一間掛著條紋遮陽棚、門口擺著蔬果箱的**超市**，旁邊幾個市集小攤。**遠景**：一座有拱形大門的**飛行學院機庫**和跑道，天空中一架**黃色小飛機**正穿過金環；沙丘上白色和橘色的**圓頂前進基地**和太陽能板；從火島飛來的**奶油白色、紅色尖頭火箭**停在沙地上；一隊**駱駝商隊**走在沙丘上。天空明亮的粉紫和淡藍，有白雲，**右上角天空飄著漂浮城堡**。東西多但分層清楚，不要擠在一起 | Top-left rounded wooden sign reading "**土島**" (Traditional Chinese) with a small cactus. A sunny, bustling Martian oasis town (**richer than the other islands**): **bottom-left the robot mascot waving, with Nini beside it** (follow the reference, goggles and teal scarf) opening arms in welcome. **Foreground**: orange-red dunes and a stone-slab path, cacti with pink blossoms, sparkling pink desert-rose crystals, a little wooden signpost. **Midground left**: a blue oasis lake with palm trees and reeds, beside it a round terracotta oasis restaurant (grassy roof with flowers, colorful bunting and string lights, sunflower pots, a small table outside with steaming dishes), **a few little animal guests** (armadillo, meerkat, marmot, small tortoise, follow the references, small) queuing or sitting at outdoor tables. **Midground right**: a little town of boxy terracotta houses, including a **supermarket** with a striped awning and crates of fruit and vegetables at the door, and a few market stalls. **Background**: a **flight academy hangar** with a big arched door and a runway, a **little yellow plane** flying through golden rings in the sky; a white-and-orange **domed forward base** with solar panels on a dune; a **cream-white rocket with a red nose** (from Fire Island) parked on the sand; a **camel caravan** walking along the dunes. Bright pink-purple and light-blue sky with white clouds, **the floating castle in the top-right sky**. Lots to see but clearly layered, not crowded |

> **收件進度（2026-12-20）**：**5 張全部收齊、家長審查通過**（金島補畫漂浮城堡後通過），原圖在 `art_inbox/lobby/island_<島>_v3.jpg`（2576×1449，16:9）。土島家長有微調提示詞：沒有小動物客人和金環，多了一道彩虹，家長確認可以。

## 交件清單（5 張）
| 檔名 | 用在 | 取代 |
|---|---|---|
| island_gold_v3 | 冒險大廳（金島） | `images/gold-island.webp` |
| island_wood_v3 | 冒險大廳（木島） | `images/islands/wood.webp` |
| island_water_v3 | 冒險大廳（水島） | `images/islands/water.webp` |
| island_fire_v3 | 冒險大廳（火島） | `images/islands/fire.webp` |
| island_earth_v3 | 冒險大廳（土島） | `images/islands/earth.webp` |

## 給工作對話（交件、家長看過之後才做）
- 轉 1200×675 webp，**用新檔名** `images/islands/<島>_v3.webp`（圖片快取不跟版本走，換新檔名才會立刻生效）；改 `js/app.js` 的 `ISLANDS` 五個 `webp`／`jpg` 路徑，`alt` 照新內容改（例：土島「火星綠洲、綠洲餐廳、前進基地、機器人和尼尼」）。
- 快取：金島那張照舊放 `sw.js` 的 `SHELL`（換成新檔名）；木、水、火、土不放 `SHELL`（照 CLAUDE.md）。
- 舊圖檔留著不刪也可以，確認新圖上線後再清。
