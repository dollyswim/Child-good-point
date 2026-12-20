# 土島超市美術提示詞（第 50、55、65 格共用；2026-12-07）

> 原稿：`docs/earth/EARTH_PLAN_V0.2.md` 第九～十一節；分鏡：`docs/earth/EARTH_STORYBOARD_DRAFT.md` 5-2、5-3、6-1。
> 家長 12-07 決定：**背景只畫空貨架，商品另外一張一張畫，由程式疊上去**（整理前的混亂、整理後的整齊都用程式擺）；區域標籤也由程式畫（圖案＋中文字＋顏色），圖上不要有任何字。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。生好傳給我審查，我只去除與外框相連的白底再接上遊戲。
2. 商品 16 張請在**同一個對話**連續生，畫風、大小比例比較一致；第 2 張起可以把第 1 張成品一起上傳當參考，並說 `same style and scale as the attached image`。
3. 萊莫不用重畫，沿用已完成的土島版 4 張（`images/earth/npc/lemo_*.webp`）。

## 共用風格（物品類，每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1
```

---

## 一、超市背景（1 張）`market_bg.webp`
直式 4:5（例如 1080×1350），**不要人物、不要商品、不要文字**。
```
Cute 3D clay-toy style game background, interior of a small cozy supermarket in a desert oasis town, fixed 45-degree isometric top-down view, warm terracotta adobe walls, sandy tiled floor, wooden beams, a few potted cacti and green plants, soft warm daylight from windows. Vertical 4:5 composition. The store has FIVE clearly separated display zones, all COMPLETELY EMPTY with no products on them:
1. top-left: a refrigerated glass-door fridge with empty white shelves (cold zone, light blue glow);
2. top-right: a wooden bread and grain shelf with three empty shelf levels;
3. middle-left: a wooden vegetable stand with empty slanted crates;
4. middle-right: a fruit stand with empty woven baskets;
5. bottom-left: a household goods shelf with empty shelf levels.
Also: a back stockroom doorway with a hanging curtain in the top corner, a small wooden checkout counter at the bottom-right, and a clear walking aisle in the middle. Above each of the five zones hang one BLANK plain wooden sign board (empty, nothing written on it). All shelves, crates and baskets must be clearly visible, evenly lit and empty. No people, no products, no text, no letters, no numbers.
```
中文：綠洲小鎮的溫馨小超市，45 度斜上方俯瞰，紅土牆、沙色地磚。5 區全部是**空的**：左上冷藏櫃、右上麵包穀物架、左中蔬菜木箱、右中水果籃、左下生活用品架；另外有倉庫門簾、右下收銀台、中間走道。每區上方掛一塊**空白**木牌（程式寫字）。

> 如果貨架被畫上商品，補一句：`IMPORTANT: every shelf, crate and basket is empty.`

---

## 二、16 種商品（每張 1:1，單一個）
共用風格後面接「主體」。**要能數數的（紅蘿蔔、馬鈴薯、番茄、雞蛋、牛奶）只畫 1 個**，遊戲裡要幾個就疊幾個。

| 區 | 檔名 | 主體（英文） | 中文 |
|---|---|---|---|
| 蔬菜 | `item_carrot` | `one fresh orange carrot with bushy green leaves` | 1 根紅蘿蔔 |
| 蔬菜 | `item_potato` | `one round brown potato with a few tiny dimples` | 1 顆馬鈴薯 |
| 蔬菜 | `item_tomato` | `one shiny round red tomato with a small green stem` | 1 顆番茄 |
| 蔬菜 | `item_broccoli` | `one fresh green broccoli head` | 1 顆花椰菜 |
| 蔬菜 | `item_mushroom` | `two small cute brown mushrooms with round caps, grouped together` | 蘑菇（2 朵一組） |
| 水果 | `item_apple` | `one shiny red apple with a leaf` | 蘋果 |
| 水果 | `item_banana` | `a small bunch of three yellow bananas` | 香蕉（一串） |
| 水果 | `item_orange` | `one round orange fruit with a green leaf` | 橘子 |
| 冷藏 | `item_egg` | `one single smooth light-brown egg standing upright` | 1 顆雞蛋 |
| 冷藏 | `item_chicken` | `a small tray of two raw chicken drumsticks wrapped in clear plastic film, clean and cute, not bloody` | 雞肉（盒裝雞腿 2 隻） |
| 冷藏 | `item_milk` | `one small white milk carton with a blue cap and a simple cute cow-spot pattern, no text` | 1 盒牛奶（乳牛斑點、沒有字） |
| 穀物麵包 | `item_rice` | `a small cloth rice sack tied with string, top open showing white rice grains, no text` | 一袋白米 |
| 穀物麵包 | `item_toast` | `a loaf of soft white sliced bread (toast) in a clear bag with a twist tie, no text` | 一條吐司 |
| 生活用品 | `item_tissue` | `a pack of four white toilet paper rolls wrapped in clear plastic, no text` | 衛生紙（4 捲一包） |
| 生活用品 | `item_soap` | `one pastel pink bar of soap with a few soap bubbles` | 肥皂 |
| 生活用品 | `item_toothpaste` | `one toothpaste tube, white with mint green stripes and cap, no text` | 牙膏 |

---

## 三、道具（4 張，1:1）
| 檔名 | 主體（英文） | 用途 |
|---|---|---|
| `basket` | `an empty red plastic shopping basket with two handles, viewed from slightly above so the empty inside is visible` | 第 65 格購物籃（商品放進去） |
| `cargo_box_closed` | `a closed cardboard delivery box taped on top, slightly worn, sturdy` | 第 55 格新貨箱（打開前） |
| `cargo_box_open` | `an open empty cardboard box with flaps folded outward, viewed from slightly above so the empty inside is visible` | 第 55 格新貨箱（打開後，商品從裡面拿出來） |
| `diary` | `a small cute hardcover diary notebook, lavender purple cover with a cream star sticker and a little orange knitted bookmark ribbon, closed, no text` | 背包「📔 萊莫的成長日記」（顏色呼應萊莫） |

> 日記內頁由程式畫（文字要清楚），不用生圖。

---

## 四、客人 2 位（各 2～3 張，白底、全身、1:1）
原稿沒有指定客人外觀，以下是建議（可以換）：土島居民用沙漠動物，和尼尼、小莉同一畫風。

### 共用角色風格（每張貼在最前面）
```
Cute chibi 3D character, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm pastel colors, children's mobile game, full body, centered, arms slightly away from body with clear gaps, plain white background, no text, square 1:1
```

### 客人 A：陸龜奶奶（第 50 格問雞蛋）`guest_tortoise_*`
（2026-12-07 家長：原本的駱駝奶奶和機會卡「坐上駱駝」重複，換成陸龜奶奶）
角色描述（每張都要貼）：
```
a kind old desert tortoise grandma standing upright, soft olive-green skin, a rounded sandy-brown shell with gentle hexagon pattern on her back, round glasses, a teal headscarf, a cozy patterned shawl, holding a small woven shopping basket
```
| 檔名 | 加在後面 |
|---|---|
| `guest_tortoise_ask` | `asking a question politely, one hand raised slightly, head tilted, gentle curious smile` |
| `guest_tortoise_thanks` | `smiling happily with eyes curved, both hands holding the basket, saying thank you` |

### 客人 B：狐獴小弟（第 55 格把商品放錯、第 65 格問衛生紙）`guest_meerkat_*`
角色描述（每張都要貼）：
```
a small meerkat boy standing upright, sandy fur with dark eye patches, big round eyes, wearing a yellow t-shirt and a little green backpack
```
| 檔名 | 加在後面 |
|---|---|
| `guest_meerkat_ask` | `asking a question, pointing forward with one paw, looking around curiously` |
| `guest_meerkat_hold` | `holding an item in both paws and turning to put it back somewhere, careless cheerful expression, not looking at the shelf` |
| `guest_meerkat_thanks` | `waving goodbye happily with a big smile` |

> 客人 B 拿著的東西請畫空手比例即可（`holding an empty space` 也可以），手上的商品由程式疊上去；如果 AI 一定要畫東西，就畫一盒牛奶，之後裁掉或直接用。

---

## 六、第 50、55 格修改：萊莫新表情 2 張＋萊莫的小板板（2026-12-08）
> 家長 12-08 試玩後決定：萊莫補「困惑」「尷尬」兩個表情；「萊莫的成長日記」改成「**萊莫的小板板**」（萊莫把今天學到的寫在提醒板上，也印一份給玩家）。

### 萊莫表情 2 張（白底、全身、1:1）
先上傳 `lemo_list.webp`（土島版萊莫）當參考，貼上面「萊莫土島版」的**共同造型**＋該張動作：
- `lemo_confused`（困惑：「咦？怎麼是麵包？」）：
  `Pose: holding a loaf of bread in one hand and staring at it with a puzzled, confused expression, head tilted to one side, one eyebrow raised and the other lowered, mouth twisted sideways, the other hand scratching the side of his beanie; a small floating question mark shape near his head (a simple shape, not a letter).`
- `lemo_awkward`（尷尬：「我常常忘記把商品放在哪裡……」）：
  `Pose: embarrassed and sheepish, one hand rubbing the back of his head under the beanie, the other hand fiddling with the apron strap, an awkward apologetic smile showing teeth, eyes looking away to the side, soft pink blush on his cheeks, a single small sweat drop on his forehead, shoulders slightly hunched.`

中文：困惑——一手拿著麵包盯著看、歪頭、一邊眉毛挑高、嘴巴歪一邊、另一手抓毛線帽，頭旁邊一個小問號形狀；尷尬——一手摸後腦勺、一手拉圍裙帶子、不好意思的傻笑、眼睛看旁邊、臉頰粉紅、額頭一滴汗、肩膀縮一點。

### 萊莫的小板板（1 張，直式 3:4）`lemo_board`
程式會把 3 句話寫在每一格右邊的空白處（AI 寫中文常常錯字，所以**圖上不要有任何字**），圖只負責木框、紙、手繪小圖。
```
Cute 3D game asset, soft clay-toy style, warm natural colors, children's mobile game. A small hanging memo board seen straight from the front: a rounded wooden frame in warm honey wood, a cream-colored paper sheet pinned on it with two little colorful push pins, an orange knitted string at the top for hanging (matching an orange beanie), and a tiny cream star sticker in one corner. The paper is divided into THREE equal horizontal rows by soft dashed pencil lines. Each row has ONE cute hand-drawn crayon-style doodle on the LEFT third, and the RIGHT two-thirds of each row is EMPTY blank paper. Row 1 doodle: a round cute face with a thought bubble containing a little checklist with one tick mark and a curved arrow pointing back (remembering what you were doing). Row 2 doodle: a tiny house shape with an apple and a milk carton sitting inside it (everything has its home). Row 3 doodle: a hanging price-tag shape with a carrot icon on it (picture labels). Doodles in crayon colors (red, green, blue, orange), simple and childlike. Vertical 3:4. No text, no letters, no numbers, no words anywhere, plain white background.
```
中文：掛起來的小提醒板，正面看；蜂蜜色圓角木框、米白色紙用兩顆彩色圖釘釘著、上面一條橘色毛線（呼應萊莫的毛線帽）、角落一個小星星貼紙。紙分成上下 3 格（虛線），每格**左邊三分之一**一個蠟筆手繪小圖、**右邊空白**（程式寫字）：①一張臉＋想法泡泡裡有打勾清單和往回的箭頭（分心時想想原本要做的事）；②小房子裡放蘋果和牛奶盒（東西都有自己的家）；③吊牌上畫紅蘿蔔（用圖案和文字標籤）。**整張不要有任何字**。

> 若畫出字：補 `IMPORTANT: the paper has absolutely no writing, only the three doodles and blank space.`


---

## 七、萊莫的小板板（二）（1 張，直式 3:4）`lemo_board2`（2026-12-08）
> 家長 12-08：小板板改成「萊莫一格一格畫圖、玩家把字卡拼到對應的格子」。第二塊（第 65 格，寫原稿第 4～6 頁）的手繪圖要配合新的三句，所以另外生一張。
> **一定要先上傳 `lemo_board.webp`**，加 `same board, same frame, same layout, same row positions and doodle sizes as the attached image, only change the three doodles`——三格的位置要和第一塊一樣，程式才能用同一套格子位置。

```
Cute 3D game asset, soft clay-toy style, warm natural colors, children's mobile game. The SAME hanging memo board as the attached image: rounded honey wooden frame, cream paper, two colorful push pins, orange knitted string at the top, tiny cream star sticker in the bottom-right corner. The paper is divided into THREE equal horizontal rows by soft dashed pencil lines, exactly like the attached image. Each row has ONE cute hand-drawn crayon-style doodle on the LEFT third, the RIGHT two-thirds of each row is EMPTY blank paper. Row 1 doodle: a small notepad with a pencil, the notepad shows three tiny food pictures (a carrot, a potato, an egg) each with an empty checkbox next to it (making a reminder list). Row 2 doodle: the same small notepad where the first two checkboxes have big green tick marks and the last one is still empty (recording what is already done). Row 3 doodle: a big magnifying glass over a red shopping basket full of vegetables, with a small green tick mark (checking one last time). Doodles in crayon colors (red, green, blue, orange), simple and childlike, same size as in the attached image. Vertical 3:4. No text, no letters, no numbers, no words anywhere, plain white background.
```
中文：跟第一塊**同一個板子**（木框、圖釘、橘色毛線、星星貼紙、三格的位置都一樣），只換左邊三張蠟筆手繪圖：
1. 第 4 頁「製作提醒清單」：小記事本＋鉛筆，本子上 3 個食物小圖（紅蘿蔔、馬鈴薯、雞蛋），旁邊各一個空的勾勾格。
2. 第 5 頁「記錄已經完成的進度」：同一本記事本，前兩格打了綠色大勾、最後一格還空著。
3. 第 6 頁「最後再檢查一次」：放大鏡照著裝滿蔬菜的紅色購物籃，旁邊一個綠色小勾。

**整張不要有任何字**（字卡由程式放）。若畫出字：補 `IMPORTANT: the paper has absolutely no writing, only the three doodles and blank space.`

## 八、小板板加長（2 張，直式 9:16）`lemo_board_long`、`lemo_board2_long`（家長 12-09）
> 家長 12-09：程式另外接在板子下面的「我的提醒」虛線框有點突兀，改請 Gemini 把**木板往下延長**，多出第 4 格給孩子用：左邊畫畫（我的提醒）、右邊放孩子選的角色（遇過的角色才能選，選 1 位）。
> - 角色名單（遇過才出現）：萊莫、尼尼、小莉、阿翔、伊格尼、洛洛、米斯、魯莫、奧提斯、冬冬……，家長 12-09 加：**小白鯨**（水島，`images/water/npc/beluga.webp`）。
> - 檔名用新的（`*_long`），舊圖留著，程式等新圖到了再切換。
> - **第 1 張**：上傳 `lemo_board.webp`；**第 2 張在同一個對話裡**接著上傳 `lemo_board2.webp`，讓兩塊延長的部分一樣。
> - 比例選 **9:16**（原圖 3:4，往下多出大約 1/3 高）。上面 3 格如果位置有一點點跑掉沒關係，程式會重新對齊。

- ✅ 2026-12-09 兩張都到了：上面三格和原圖一樣、第 4 格空白、星星在右下角，兩塊版面完全一致。去白底（與外框相連＋繩子和木框圍起來的白色三角形），縮成 720×1280 存 `images/earth/market/`，不放 SHELL。
  - 角色：萊莫用 `lemo_wave`、`lemo_surprised`（捧臉）2 張，魯莫 `rumo_unsure`、咚咚 `dongdong_nod` 各 1 張（家長 12-09）。

### 第 1 張 `lemo_board_long`（附 `lemo_board.webp`）
```
Cute 3D game asset, soft clay-toy style, warm natural colors, children's mobile game. Edit the attached hanging memo board: make the SAME board TALLER by extending the wooden frame and the cream paper downward. Keep the top part exactly as in the attached image: the orange knitted string, the two colorful push pins, the three rows with the same crayon doodles on the left and empty blank paper on the right, and the soft dashed pencil lines between rows. Below the third row, add a soft dashed pencil line and a NEW FOURTH section that is about one and a half times as tall as one row. The fourth section is completely EMPTY blank cream paper: the left two-thirds is a clean area for a child to draw on, the right one-third is an empty space (nothing drawn there). Move the tiny cream star sticker to the bottom-right corner of the longer board. Same honey wood frame thickness, same rounded corners, same lighting. Vertical 9:16. No text, no letters, no numbers, no words anywhere, nothing drawn in the fourth section, plain white background, no shadow.
```
中文：把附的小板板**往下拉長**：上面原本的橘色毛線、兩顆圖釘、三格蠟筆圖和虛線都不變；第 3 格下面再一條虛線，多出**第 4 格**（大約 1.5 格高），整格都是空白米色紙（左邊三分之二給孩子畫，右邊三分之一空著放角色，都不要畫東西）；星星貼紙移到加長後的右下角；木框粗細、圓角、光線一樣。**整張不要有任何字**。

### 第 2 張 `lemo_board2_long`（同一個對話，附 `lemo_board2.webp`）
```
Do exactly the same extension to this second board (attached): same new length, same fourth empty section with the same height and dashed line as the board you just made, star sticker at the bottom-right corner. Keep its three doodles and everything in the top part unchanged. Vertical 9:16. No text, no letters, no numbers, no words anywhere, nothing drawn in the fourth section, plain white background, no shadow.
```
中文：第二塊照第一塊一模一樣地加長（第 4 格高度、虛線、星星位置都一樣），上面三格的圖不變。

> 若第 4 格被畫了東西（線條、圖案、字）：補 `IMPORTANT: the fourth section must be completely blank paper.`
> 若上面三格的圖被改掉：補 `Do not redraw the top three rows, copy them from the attached image.`

---

## 生圖順序建議
1. 先生**背景**，傳給我確認 5 區位置清楚、全部是空的（這張決定程式怎麼擺商品）。
2. 再生 **16 種商品**（同一個對話）。
3. 道具 4 張、客人 5 張最後。

合計：背景 1＋商品 16＋道具 4＋客人 5＝**26 張**（客人 A 已改陸龜奶奶）。

## 審查紀錄
### 2026-12-07 背景＋16 種商品：✅ 定案（已存 `images/earth/market/`，還沒接進遊戲）
- `market_bg.webp`（12-07 換成三層冷藏櫃版 `market_bg2.webp`）：家長圖 1856×2304 縮成 1080×1340。5 區全空、5 塊空白木牌、倉庫門簾、收銀台都有。木牌是斜的 → 區域名稱用程式貼（斜字或木牌下方的平標籤，試玩版再給家長選）；水果攤只用前排 6 個籃子。
- 16 種商品：只去除與外框相連的白底，640×640 透明 webp。白色／透明塑膠商品（牛奶、牙膏、衛生紙、吐司、雞肉）門檻 246，馬鈴薯（有灰影子）門檻 150，其他 226。
- 白米第一版米粒像白豆子 → 重生（細米粒＋木勺）；番茄第一版和蘋果太像 → 重生（扁圓、一瓣一瓣、橘紅、大星形綠蒂）。兩張都用重生版。
- 超市素材全部到齊（26 張）。

### 2026-12-07 道具 4 張
- ✅ `cargo_box_closed`、`cargo_box_open`、`diary`：去背（門檻 226）後存 `images/earth/market/`。日記書籤是橘色毛線，呼應萊莫的毛線帽。
- ❌ `basket` 第一版：側面鏤空洞洞被籃子圍住，照規則不能去掉，會透出白色補丁；還有 4 個提把。家長選重生，提示詞：
```
an empty red plastic shopping basket with SOLID sides (no holes, no cutouts, no mesh), only a few shallow decorative grooves on the sides, two red handles folded down flat outward resting on the left and right rim, viewed from slightly above so the empty inside is clearly visible
```
- ✅ `basket` 重生版：側面實心、一個提把。提把和籃子後緣之間圍出一條白縫（不和外框相連）→ 家長同意特例：只多去掉這一塊被圍住的白色（籃子全紅、沒有白色部分）。

### 2026-12-07 客人 4 張：✅
- `guest_tortoise_ask`、`guest_tortoise_thanks`（陸龜奶奶）、`guest_meerkat_ask`、`guest_meerkat_thanks`（狐獴小弟）：只去除與外框相連的白底（門檻 226），存 `images/earth/market/`。
- 被圍住、沒去掉的白色：狐獴的眼白（本來就要保留）；陸龜右邊眼鏡框和頭巾之間一小點（約 20×47px／2000px，遊戲大小看不到）。
- 2026-12-07 家長改成**霧面**質感重生 5 張（陸龜 2、狐獴 3，含 `guest_meerkat_hold`：雙手在胸前捧著空的位置，商品由程式疊上去），取代上面的亮面版，檔名不變（還沒接進遊戲，沒有快取問題）。被圍住的白色同上（狐獴眼白保留、陸龜眼鏡邊一小點）。

- 2026-12-07 家長：貨架上的肥皂不該有泡泡 → `item_soap` 換成盒裝肥皂（粉紅＋奶油色紙盒、盒上印肥皂圖、沒有字），檔名不變。

---

## 五、正面特寫貨架 5 張（家長 12-07 選「先 D 再 C」；檔名 `zoom_*.webp`）
45 度總覽太擠 → 點一區切到正面特寫。現在由程式畫木板格子（D），這 5 張來了換上就是 C。每張**直式 4:5（例如 1080×1350）**、正面平視、全部空的、不要字。同一個對話連續生；第 1 張可附 `market_bg.webp` 並加 `same art style and wood colors as the attached image`，第 2 張起附第 1 張特寫。

### 共用風格（每張貼在最前面）
```
Cute 3D clay-toy style game background, soft rounded chunky shapes, gentle glossy highlights, soft warm studio lighting, children's mobile game. STRAIGHT-ON FRONT VIEW, eye level, flat orthographic look, no perspective tilt, no 45-degree angle, perfectly horizontal shelves, symmetrical and centered. Warm terracotta adobe wall behind, a thin strip of sandy tiled floor at the bottom. Vertical 4:5 composition, the furniture fills most of the frame. At the top center hangs ONE blank plain wooden sign board, straight and level, completely empty. Everything is EMPTY: no products, no food, no items. No people, no text, no letters, no numbers, no logos.
```

| 檔名 | 主體（英文） | 中文 |
|---|---|---|
| `zoom_cold` | `A refrigerated display fridge seen from the front with its glass doors fully open (or no doors), cool light-blue inner glow, white interior with THREE wide empty horizontal shelves, evenly spaced, each shelf with plenty of empty space.` | 冷藏櫃，門打開，3 層空白色層板 |
| `zoom_veg` | `A wooden vegetable stand seen from the front with SIX empty wooden crates arranged in two rows of three, crates tilted slightly toward the viewer so the empty inside is visible, crates the same size and evenly spaced.` | 蔬菜木架，6 個空木箱（2 排 × 3） |
| `zoom_fruit` | `A two-tier wooden fruit stand seen from the front with SIX empty woven baskets arranged in two rows of three, baskets tilted slightly toward the viewer so the empty inside is visible, same size and evenly spaced.` | 兩層水果架，6 個空編織籃（2 排 × 3） |
| `zoom_grain` | `A warm wooden bakery and grain shelf seen from the front with THREE long empty horizontal shelf levels, evenly spaced, rounded wooden side panels.` | 麵包穀物木架，3 層空層板 |
| `zoom_home` | `A tidy wooden household goods shelf seen from the front with THREE long empty horizontal shelf levels, evenly spaced, slightly lighter wood with soft pastel lavender accents on the side panels.` | 生活用品木架，3 層空層板、淡紫側板 |

> 貨架被畫上商品時補一句：`IMPORTANT: every shelf, crate and basket is completely empty.`

### 審查紀錄（12-07）
- 5 張都通過；滿版背景不去背，縮成 1080×1340。冷藏櫃第一版 3 片層板（每層太矮）→ 重生：
```
A refrigerated display fridge seen from the front, no doors, cool light-blue inner glow, white interior divided by only ONE horizontal shelf into TWO tall empty compartments of equal height (upper and lower), each compartment tall and roomy, plus a white base with vents at the bottom. Exactly two compartments, not more.
```
  重生結果是 2 片層板（3 格），中、下兩格夠高，採用。生活用品架沒有淡紫色側板，家長決定先用。
- ✅ 2026-12-08 `lemo_confused`（拿麵包、問號、抓頭）、`lemo_awkward`（摸頭、拉圍裙帶、臉紅、汗滴）：只去與外框相連的白底（門檻 226），縮成和其他萊莫一樣 640×640、身高 609px，存 `images/earth/npc/`（不放 SHELL）。`lemo_board` 還沒到。
- ✅ 2026-12-08 `lemo_board`：家長改寫提示詞自己產圖（三格：蝴蝶分心→箭頭回到想做的事、商品放進有圖案標籤的籃子、貼圖案標籤的籃子），已透明，縮成 720×960 存 `images/earth/market/`；字由程式寫在右邊。`lemo_confused`、`lemo_awkward` 補去手臂和頭之間的白底。

## 收銀台（家長 12-09 追加：第 65 格結尾陸龜奶奶結帳；之後「超市小店員」共用）
場景共用風格：`Cute 3D game background, soft clay-toy style, rounded chunky shapes, warm natural colors, soft lighting, children's mobile game, no characters, no people, no text, no letters, no numbers, no logos, portrait 4:5`
物品共用風格：同料理教室物品類，最後加 `no shadow`。

| 檔名 | 參考圖 | 主體（英文） |
|---|---|---|
| `checkout_bg` | `zoom_home.webp`、`market_bg2.webp` | `front view close-up of a small cozy supermarket checkout counter, the counter runs across the lower half of the image, an empty flat area on the left side of the counter for placing a shopping basket, a built-in barcode scanner glass window with a soft red light in the middle of the counter top, a small blank display screen on a short stand facing the viewer, a wooden cash drawer at the front right of the counter (closed), an empty flat area on the right side for a paper bag, red earth adobe wall behind, simple and uncluttered` |
| `cash_drawer` | `checkout_bg`（收銀機） | `one open wooden cash register drawer pulled out, seen from 45 degrees above, with three round empty coin compartments side by side, empty, no money, no paper bills, chunky rounded edges, same brown wood as a toy cash register` |
| `coin_1`／`coin_5`／`coin_10` | 同一個對話連續生 | `one small round copper-colored coin`／`one medium round silver coin`／`one large round gold coin` ＋ `completely blank smooth face with a thin raised rim, no symbols`（數字由程式寫） |
| `paper_bag` | — | `one cute brown kraft paper shopping bag with two paper handles, open top, empty, standing upright` |

- ✅ 2026-12-09 `checkout_bg`（縮成 1080×1350）、`coin_1`、`coin_5`、`coin_10`、`paper_bag`（640×640 透明）存 `images/earth/market/`，不放 SHELL。
  - 去白底：與外框相連的白底＋紙袋把手中間的白洞；銀幣太接近白色，改用較嚴格門檻（最小值 ≥252、飽和 ≤6），邊緣完整。
  - 收銀機自帶按鍵只當裝飾，計算機由程式畫；三枚錢幣一樣大，程式依面額縮放。
- ✅ 2026-12-09 `cash_drawer`：木色和收銀機抽屜一致，3 個空圓格；只去與外框相連的白底，640×640 透明，存 `images/earth/market/`。

## 條碼槍 `barcode_scanner`（家長 12-09：結帳要有「用條碼機嗶條碼」的步驟）
> 家長選：**手持條碼槍**，孩子拿著去對準商品上的條碼才「嗶」；條碼是程式畫的小貼紙（每樣商品位置不同），嗶聲也由程式發出。
> 附 `checkout_bg.webp`，加 `same art style and wood colors as the attached image`，讓條碼槍和收銀機是一套。

先貼「共用風格（物品類）」，再接：
```
One cute handheld barcode scanner gun for a toy supermarket checkout, side view with the scanning head pointing to the LEFT, chunky rounded cream-white plastic body with a warm wooden-brown grip handle, a small round red trigger button, the scanning window on the front end is a dark glass strip glowing with a soft thin red laser light, a short coiled cream cable hanging from the bottom of the handle (cut short, not connected to anything), same art style and wood colors as the attached image. No shadow.
```
中文：手持條碼槍、側面看、**槍頭朝左**（程式用槍頭的位置判斷有沒有對到條碼）；奶油白圓胖機身＋木頭色握把（和收銀機一套）、紅色小按鈕、槍頭是暗色玻璃加一條細細的紅色雷射光、握把下面一小段捲捲的線（剪短、不接東西）。**整張不要有任何字**。
> 若槍頭朝右：補 `the scanning head must point to the LEFT side of the image.`；若畫出條碼或字：補 `no barcode, no text on the scanner.`

---

## 超市小店員新客人（家長 12-09；共用風格同客人，改霧面：`soft matte finish`，最後加 `no shadow`；附 `guest_tortoise_ask` 當畫風參考）
### 客人：土撥鼠爸爸 `guest_marmot_*`（中途改主意）
角色描述：`a friendly chubby groundhog dad standing upright, warm brown fur with a cream belly, small round ears, big front teeth, wearing a green knitted vest and a small cap, holding a woven shopping basket`
| 檔名 | 加在後面 |
|---|---|
| `guest_marmot_ask` | `asking politely, one paw raised, friendly smile` |
| `guest_marmot_oops` | `scratching his head with one paw, embarrassed apologetic smile, a little sweat drop, just changed his mind` |
| `guest_marmot_thanks` | `smiling happily with eyes curved, holding the basket up, saying thank you` |

### 客人：犰狳阿姨 `guest_armadillo_*`（一起檢查購物籃；家長：不要駱駝或羊駝）
角色描述：`a gentle armadillo auntie standing upright, rounded segmented sandy-beige shell on her back, soft pink-tan face and small round ears, a little flower hair clip, wearing a soft orange apron dress, holding a small paper shopping list in one hand and a woven shopping basket in the other`（清單是空白紙，字由程式寫）
| 檔名 | 加在後面 |
|---|---|
| `guest_armadillo_ask` | `cheerfully showing her shopping list, proud smile` |
| `guest_armadillo_forgot` | `looking at the list then at her basket, puzzled face, one finger on her cheek, a small question mark above her head` |
| `guest_armadillo_thanks` | `smiling happily with eyes curved, hugging the shopping list, saying thank you` |

- ✅ 2026-12-09 土撥鼠爸爸、犰狳阿姨各 3 張到圖（壓縮檔，同批的收銀台素材和已存的相同），640×640 透明，存 `images/earth/market/`，不放 SHELL。
  - 去白底：與外框相連的白底＋土撥鼠提籃把手圍起來的白洞（家長 12-09 指出手和籃子之間還有白色，已去掉）；犰狳阿姨手上的清單紙不是純白，完整保留。

### 狐獴小弟補 2 張（帶零用錢）：附 `guest_meerkat_ask`，加 `same character as the attached image`
| 檔名 | 加在後面 |
|---|---|
| `guest_meerkat_coins` | `holding a few coins in both open paws, showing them proudly, happy smile` |
| `guest_meerkat_think` | `looking at two snacks with a thinking face, one paw on his chin, choosing which one to keep` |

- ✅ 2026-12-09 `guest_meerkat_coins`（一手拿 1 枚金幣、一手攤開）、`guest_meerkat_think`（摸下巴想，頭上思考泡泡有甜甜圈和餅乾），和 `guest_meerkat_ask` 同一個角色；640×640 透明，存 `images/earth/market/`，不放 SHELL。
  - 去白底：只去與外框相連的白底（眼白很大，不去圍起來的白洞）；`think` 另外去掉腳底的灰色陰影和兩腿之間的白縫（只處理圖的下方 30%）；思考泡泡保留。
  - 同日家長重做 `guest_meerkat_think`（沒有腳底陰影），同檔名換上（程式還沒用到，不用換檔名）。

---

## 九、我的餐廳採購新商品＋50 元硬幣（家長 12-20；我的餐廳經營模式 3a）
圖到之前程式先用表情符號（🌾 麵粉、🧊 冰塊）、50 元硬幣由程式畫金色圓圈。共用風格用上面「物品類」那段，最後加 `no shadow`；附 `item_rice.webp`（或任一張超市商品）並加 `same style and scale as the attached image`。交件放 `art_inbox/earth/market/`。

| 檔名 | 參考圖 | 主體（英文） | 中文 |
|---|---|---|---|
| `item_flour` | `item_rice.webp` | `one small soft paper sack of flour, cream-white paper bag folded closed at the top, a simple cute wheat-stalk picture printed on the front, a little white flour dust at the bottom, no text` | 1 包麵粉（紙袋、印麥穗圖、沒有字） |
| `item_ice` | `item_milk.webp` | `one small clear plastic bag full of chunky light-blue ice cubes, tied at the top with a little blue twist tie, a few tiny sparkle highlights, no text` | 1 袋冰塊（透明袋、淡藍冰塊、藍色綁帶） |
| `coin_50` | `coin_10.webp` | `one extra-large round gold coin, a bit bigger and thicker than the attached gold coin, slightly brighter warm gold, double raised rim, completely blank smooth face, no symbols` | 50 元硬幣（比 10 元大一點、雙圈邊、空白面；數字由程式寫） |

- 五島特產（火山香料、章魚、榛果、紅茶包、黃金珍珠）採購時沿用尋寶書的圖，不另外畫（目前先用表情符號，3b 接書上的圖）。
- 3b（營業）另外要做烤肉、蛋糕、章魚燒 3 個做菜小遊戲的提示詞，等 3b 開工時再寫（菜的成品圖已有 `images/earth/resto/dish_*.webp`）。
- ✅ 2026-12-20 `coin_50`、`item_flour`、`item_ice` 交件：只去與外框相連的白底（門檻 240、飽和 ≤12），冰塊透明袋子保留；縮成 640×640 透明 webp 存 `images/earth/market/`（不放 SHELL）。硬幣和 `coin_10` 一樣留邊（硬幣 392px），商品底部對齊其他商品（高 609px）。採購頁麵粉、冰塊改用圖；收銀的 50 元改用圖（拿掉程式畫的金色圓圈）。
