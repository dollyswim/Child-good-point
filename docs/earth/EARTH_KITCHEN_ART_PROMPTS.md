# 土島料理教室美術提示詞（第 78 格；第 95、100 格餐廳也會共用；2026-12-08）

> 原稿：`docs/earth/EARTH_PLAN_V0.2.md` 第十二、十三節；分鏡：`docs/earth/EARTH_STORYBOARD_DRAFT.md` 7-2。
> 家長 12-08 決定：
> - **畫面跟超市一樣**：一張 45 度廚房總覽，點一區放大成正面特寫（水槽、備料檯、瓦斯爐）。背景全部空的，器具、食材另外一張一張畫，由程式疊上去。
> - **湯碗兩種都生**：空碗＋只有湯底的碗＋煮熟的食材小塊（給程式疊，之後自創料理共用），另外一張完整的蔬菜湯當保底。
> - 水滴、泡泡、蒸氣、冒泡、進度條、工具影子、食譜清單、✓ 記號都由程式畫，**圖上不要有任何字**。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。生好傳給我審查，我只去除與外框相連的白底再接上遊戲；背景是滿版，不去背。
2. **同一組請在同一個對話連續生**（背景 4 張一組、器具一組、食材一組），畫風和大小比例比較一致。第 2 張起把第 1 張成品一起上傳當參考，並說 `same style and scale as the attached image`。
3. 不用重畫的圖：
   - 小莉 3 張已經有了：`xiaoli_talk`（說話）、`xiaoli_smile`（微笑）、`xiaoli_cook`（料理中），在 `images/earth/npc/`。
   - 完整的紅蘿蔔、馬鈴薯、番茄、雞蛋、牛奶沿用超市的 `item_*.webp`（第 1 步從冰箱、食材櫃拿出來就是這些）。
4. 背景第 1 張可以附超市的 `market_bg2.webp`，加 `same art style, wall and wood colors as the attached image`，土島的紅土牆、木頭顏色會一致。

## 共用風格（物品類，每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1
```

---

## 一、廚房總覽（1 張）`kitchen_bg.webp`
直式 4:5（例如 1080×1350），**不要人物、不要器具、不要食材、不要文字**。

> 家長 12-09：配置改成一般家庭廚房常見的 **L 型**——照做菜順序沿兩面後牆排成一條連續檯面：冰箱 → 水槽（窗戶在水槽上面）→ 轉角備料檯（工具掛架在它上面的牆上）→ 瓦斯爐（不在窗戶下面）→ 盛盤檯；前方空地放出餐檯和圓桌。動線沿著牆走，沒有回頭路。
> 配置草圖（程式畫的方塊圖）：`docs/earth/sketch/kitchen_layout_iso.png`（45 度）、`kitchen_layout_plan.png`（平面＋45 度並排）。生圖時把 45 度草圖和超市背景一起上傳，提示詞最後加 `Follow the furniture layout of the attached sketch, but draw it in the cute clay-toy style.`

```
Cute 3D clay-toy style game background, interior of a small cozy cooking classroom kitchen in a desert oasis town, fixed 45-degree isometric top-down view, warm terracotta adobe walls, sandy tiled floor, wooden beams, rounded clay shapes, terracotta pottery accents, soft warm daylight. Vertical 4:5 composition. An L-SHAPED kitchen: one continuous wooden counter runs along BOTH back walls and meets in the back corner, in cooking order:
1. on the LEFT back wall, nearest the front: a rounded cream refrigerator with its door open showing empty white shelves, and a small wooden pantry shelf with empty woven baskets next to it;
2. then on the same LEFT wall: a sink with a curved faucet and an empty basin, with a window ABOVE the sink showing a red tiled roof and green plants outside;
3. in the BACK CORNER: a clear empty prep counter, and on the RIGHT wall above it a wooden wall rack with a row of FOUR empty hooks and one empty shelf (for tools to hang back in place);
4. then on the RIGHT back wall: a small stove with two empty round burners, no pots, NOT under a window;
5. then at the end of the RIGHT wall: an empty plating counter.
In the open front area: a small empty serving counter on the right, and a round wooden dining table with four little stools on the left. The middle of the floor is a clear open walking space. All counters, shelves and the stove are clearly visible, evenly lit and EMPTY. No people, no pots, no pans, no knives, no food, no dishes, no text, no letters, no numbers.
```
中文：綠洲小鎮的溫馨料理教室，45 度斜上方俯瞰，紅土牆、沙色地磚。**L 型**連續檯面沿兩面後牆，照做菜順序：
1. 左後牆最前面：冰箱（門打開、空層板）＋小食材櫃（空籃子）
2. 左後牆：水槽，**窗戶在水槽上面**（看得到紅屋頂）
3. 轉角：空的備料檯，上面的牆掛工具掛架（4 個空掛勾＋一層空板子）
4. 右後牆：小瓦斯爐（兩個空爐口、沒有鍋子、**不在窗戶下面**）
5. 右後牆最後：空的盛盤檯
6. 前方空地：右邊出餐檯、左邊圓木桌＋4 張小凳子；地板中間空著當走道

> 如果被畫上鍋子或食材，補一句：`IMPORTANT: every counter, shelf and burner is completely empty, no cookware and no food anywhere.`

---

## 二、正面特寫 3 張（`zoom_*.webp`）
點總覽的一區就切到正面特寫，孩子在這裡洗菜、切菜、煮湯。每張**直式 4:5（例如 1080×1350）**、正面平視、全部空的、不要字。第 1 張附 `kitchen_bg.webp` 並加 `same art style and colors as the attached image`，第 2 張起附第 1 張特寫。

### 共用風格（每張貼在最前面）
```
Cute 3D clay-toy style game background, soft rounded chunky shapes, gentle glossy highlights, soft warm studio lighting, children's mobile game. STRAIGHT-ON FRONT VIEW, eye level looking slightly down at the counter top, flat orthographic look, no 45-degree angle, perfectly horizontal counter edge, symmetrical and centered. Warm terracotta adobe wall behind with a few cream tiles. Vertical 4:5 composition, the counter fills the lower half of the frame with a large clear empty work area. Everything is EMPTY: no food, no tools, no dishes. No people, no text, no letters, no numbers, no logos.
```

| 檔名 | 主體（英文） | 中文（用在哪一步） |
|---|---|---|
| `zoom_sink` | `A wide rounded sink basin set into a wooden counter, seen from the front and slightly above so the EMPTY inside of the basin is clearly visible, a cute curved faucet with a round handle above it, a small window on the wall above the sink showing a red tiled roof outside, a little empty wooden drying rack on the right side of the counter.` | 水槽：洗菜（第 2 步）、洗鍋子和砧板（第 7 步） |
| `zoom_prep` | `A long wooden prep counter seen from the front and slightly above, a large EMPTY smooth work surface in the middle. On the wall above the counter: a wooden rack with FOUR empty hooks evenly spaced in a row, and below it one empty wooden shelf, so tools can be hung back in fixed places.` | 備料檯：放食材（第 1 步）、切菜（第 3 步）、盛湯（第 6 步）、工具歸位（第 7 步） |
| `zoom_stove` | `A cute small clay stove seen from the front and slightly above, ONE large round EMPTY burner in the center of the stove top, two round control knobs on the front panel, a little empty space on each side of the stove top, plain wall behind (no window).` | 瓦斯爐：下鍋、煮湯（第 4、5 步）；火焰由程式畫 |

> 被畫上東西時補一句：`IMPORTANT: the counter, sink, hooks, shelf and burner are completely empty.`

---

## 三、器具（11 張，1:1，單一個）
共用風格後面接「主體」。**鍋子、砧板、碗請在同一個對話生**，大小比例才會對得上（鍋子要放得進爐口，碗要放得進備料檯）。

| 檔名 | 主體（英文） | 中文（用在哪一步） |
|---|---|---|
| `cutting_board` | `one clean rounded wooden cutting board with a small handle hole, viewed from slightly above, empty` | 乾淨砧板（第 3 步） |
| `cutting_board_dirty` | `the same rounded wooden cutting board, a few small orange carrot bits and red tomato juice stains on it, slightly messy, cute not gross` | 切完的髒砧板（第 7 步洗乾淨後換回 `cutting_board`） |
| `knife` | `one cute kitchen knife with a rounded blade tip and a chunky orange wooden handle, lying flat, friendly and safe looking` | 菜刀（切菜時跟著手指走；第 7 步歸位） |
| `soup_pot` | `one empty cream-colored clay soup pot with two round side handles, viewed from slightly above so the EMPTY inside is visible, no lid` | 空湯鍋（第 4 步把食材放進去） |
| `soup_pot_cooking` | `the same cream-colored clay soup pot filled almost to the top with orange-red vegetable soup, visible carrot cubes, potato chunks and tomato pieces floating on the surface, viewed from slightly above, no steam` | 煮湯中的鍋子（冒泡、蒸氣由程式畫） |
| `soup_pot_dirty` | `the same cream-colored clay soup pot, empty, with a little leftover orange soup stain around the inside, cute not gross` | 用過的鍋子（第 7 步洗乾淨後換回 `soup_pot`） |
| `ladle` | `one cute wooden soup ladle with a round deep scoop and a long handle, lying flat` | 湯杓（第 6 步盛湯） |
| `sponge` | `one cute soft yellow kitchen sponge with a green scrub side` | 菜瓜布（第 7 步洗東西） |
| `bowl_empty` | `one empty round terracotta soup bowl with a cream inside glaze, viewed from 45 degrees above so the EMPTY inside is clearly visible` | 空湯碗 |
| `bowl_broth` | `the SAME terracotta soup bowl, same angle and same size, filled with smooth plain orange-red tomato broth only, NO vegetable pieces, flat soup surface` | 只有湯底的碗（程式把熟食材疊在湯面上） |
| `bowl_soup` | `the SAME terracotta soup bowl, same angle and same size, filled with hearty vegetable soup: orange-red tomato broth with visible soft carrot cubes, potato chunks and tomato pieces, a tiny green herb leaf on top, no steam` | 完整的蔬菜湯（保底：疊起來不好看就用這張；第 78 格結尾、之後餐廳也用） |

> 三個碗一定要**同一個角度、同樣大小**：先生 `bowl_empty`，再上傳它生另外兩張，加 `same bowl, same angle, same size, same position as the attached image`。

---

## 四、食材狀態（6 張，1:1）
完整的食材沿用超市圖，這裡只畫**切好的**和**煮熟的**。

| 檔名 | 主體（英文） | 中文（用在哪一步） |
|---|---|---|
| `carrot_diced` | `a small neat pile of fresh orange carrot cubes, about ten cubes, raw and bright` | 紅蘿蔔切丁（第 3 步切完換成這張） |
| `potato_chunks` | `a small neat pile of peeled raw potato chunks, pale yellow, about six chunks` | 馬鈴薯切塊 |
| `tomato_chunks` | `a small neat pile of fresh red tomato chunks with juicy insides showing, about six chunks` | 番茄切塊 |
| `carrot_cooked` | `a few soft cooked carrot cubes, slightly darker orange and glossy, scattered loosely, viewed from 45 degrees above, small` | 煮熟的紅蘿蔔小塊（疊在 `bowl_broth` 湯面上） |
| `potato_cooked` | `a few soft cooked potato chunks, warm golden yellow and glossy, scattered loosely, viewed from 45 degrees above, small` | 煮熟的馬鈴薯小塊 |
| `tomato_cooked` | `a few soft cooked tomato pieces, deep red and glossy, slightly melted edges, scattered loosely, viewed from 45 degrees above, small` | 煮熟的番茄小塊 |

> 切好的 3 張請和超市的 `item_carrot`、`item_potato`、`item_tomato` 附在一起生，加 `same vegetable, same colors as the attached image`，切前切後才看得出是同一顆。
> 煮熟的 3 張請附 `bowl_broth` 一起生，加 `small enough to float on the soup in the attached bowl`。

---

## 五、小莉新表情（1 張，可以不做）`xiaoli_hope`
結尾小莉說「冒險者，你願意和我一起開餐廳嗎？」。不做的話沿用 `xiaoli_talk`。先上傳 `xiaoli_smile.webp` 當參考：
```
Cute chibi 3D character, soft clay-toy style, same character as the attached image (a fennec fox girl chef with big ears, white chef hat and green apron with a carrot patch), full body, centered, plain white background, no text, square 1:1. Pose: both paws clasped together in front of her chest, leaning forward a little, big hopeful sparkling eyes looking at the viewer, a shy hopeful smile, ears perked up, tail curled.
```
中文：雙手在胸前交握、身體往前傾一點、眼睛閃閃發亮看著玩家、害羞又期待的笑、耳朵豎起來。

---

## 生圖順序建議
1. 先生**總覽** `kitchen_bg`，傳給我確認 6 區位置清楚、全部是空的（這張決定程式怎麼擺）。
2. 再生 **3 張特寫**（同一個對話）。
3. 器具 11 張（同一個對話，碗 3 張照上面的方法對齊）。
4. 食材 6 張。
5. 小莉新表情（可以不做）。

合計：背景 4＋器具 11＋食材 6＝**21 張**（＋小莉 1 張，可以不做）。

## 審查紀錄
### 2026-12-09 `kitchen_bg`：✅ 通過（已存 `images/earth/kitchen/kitchen_bg.webp`，1080×1350，不放 SHELL，還沒接進遊戲）
- 家長圖 1817×2272（4:5）縮成 1080×1350；滿版背景不去背。
- 照 L 型配置：左後牆由前往後是食材櫃（2 個空籃子）→ 冰箱（門打開、空層板）→ 水槽（窗戶在正上方，看得到紅屋頂）→ 檯面 → 轉角；右後牆是轉角檯面（上方 4 個掛勾＋一層板）→ 瓦斯爐（兩個爐口＋烤箱門，不在窗下）→ 盛盤檯；前方左邊圓桌＋4 張凳子、右邊出餐檯；全部是空的、沒有字。
- 多出來的：左後牆轉角上方一塊小層板、右後牆兩個牆龕放陶罐（裝飾，可以留著）、最左邊一扇小窗。
- 點擊區草量（`docs/earth/sketch/kitchen_bg_zones.png`）：每區至少約寬 15%、高 18%（手機上約 55×85px），點得到。下方約四分之一是空地板，留給小莉、尼尼、萊莫站。

### 2026-12-09 3 張特寫：✅ 通過（已存 `images/earth/kitchen/zoom_sink.webp`、`zoom_prep.webp`、`zoom_stove.webp`，1080×1350，不放 SHELL）
- 都是 1817×2272（4:5），正面略俯視；牆色、木頭、地磚和 `kitchen_bg` 一致；全部空的、沒有字。
- `zoom_sink`：窗戶在水槽正上方（紅屋頂、綠葉）、彎水龍頭＋兩個旋鈕、灰藍色空水槽（和總覽同色）、右邊空的木頭瀝水架；左右都有檯面可以放食材。洗菜的水流、泡泡由程式畫在水槽上。
- `zoom_prep`：4 個掛勾＋一層板（工具歸位：菜刀、湯杓、菜瓜布等掛勾，砧板放層板）、下半部一大片空檯面（放砧板切菜、盛湯）。上半部空牆可以放食譜清單。
- `zoom_stove`：提示詞寫一個大爐口，圖是**兩個爐口**＋烤箱門——和總覽一致，採用。爐子不在窗下；左右都有檯面。上半部空牆留給蒸氣、進度條、食譜清單。
  - 給器具組：湯鍋放在爐子正中間、蓋住兩個爐口（約占畫面寬 35～40%），生 `soup_pot` 時可以附這張說 `the pot should sit centered on the stove top of the attached image`。


### 2026-12-09 器具 11 張（第一版）：⚠️ 要修，交給 Gemini 改圖
- 2048×2048 白底。三個碗的位置和大小完全一樣、三個鍋完全一樣、兩塊砧板完全一樣 ✅（換狀態時圖不會跳）。
- 內容：髒砧板有紅蘿蔔丁和番茄漬、煮湯中的鍋看得到蔬菜、髒鍋有殘漬、三個碗（空碗／只有湯／整碗湯加香草）都正確 ✅。
- 要改：
  1. 全部都有灰色影子，程式去背會留一圈灰邊；影子夾住的白色（例如湯杓柄和影子中間）程式也去不掉。
  2. 菜刀是尖頭，提示詞要的是**圓頭安全刀**。
  3. 菜瓜布黃色加大圓洞，看起來像起司。
  4. 鍋把手的洞、砧板把手的洞：要是純白（#FFFFFF），程式才能放心去掉。
- 修改提示詞見下方〈給 Gemini 的修改提示詞〉。改好後由程式只去掉和外框相連的白底，把手洞另外處理（已經得到家長同意才去）。

## 給 Gemini 的修改提示詞（器具第一版修正）
**用法**：一次上傳**一張**原圖，貼「共用」＋那張的「個別」。同一組（碗 3 張、鍋 3 張、砧板 2 張）要在**同一個對話**裡連續改，第一張改好後，後面幾張多附上第一張改好的圖，說 `match the size and position of the previous edited image exactly`。

### 共用（每張都貼）
```
Edit the attached image. Keep the object exactly the same: same shape, colors, clay texture, angle, size and position in the frame. Do not redraw or restyle it.
Changes:
1. Remove ALL shadows: no drop shadow, no cast shadow, no contact shadow, no gray haze around or under the object.
2. Make the whole background pure flat white (#FFFFFF), edge to edge, with no gradient, no vignette, no floor.
3. Any hole or gap you can see through (handle holes, gaps between parts) must show the same pure white background (#FFFFFF), not gray.
Output: square 1:1, same resolution as the input.
```

### 個別
| 檔名 | 共用之後再加 |
|---|---|
| `cutting_board`、`cutting_board_dirty` | `The hole in the handle must be pure white.`（髒的那張加：`Keep the carrot cubes and tomato stain exactly as they are.`） |
| `knife` | `Also change the blade tip: make it a rounded, blunt tip like a child-safe kitchen knife (no sharp point). Keep the handle and blade length the same.` |
| `soup_pot`、`soup_pot_cooking`、`soup_pot_dirty` | `The two holes in the side handles must be pure white.`（煮湯中那張加：`Keep the soup and vegetables exactly as they are.`；不要加蒸氣，蒸氣由程式畫） |
| `ladle` | `Pay special attention to the area between the handle and the bowl of the ladle: it must be pure white with no shadow.` |
| `sponge` | `Also make it look clearly like a kitchen sponge, not cheese: a flat rectangular block, light yellow, covered with many tiny irregular pores (no large round holes), with a thicker dark green scrubbing pad layer on the bottom.` |
| `bowl_empty`、`bowl_broth`、`bowl_soup` | 只貼共用（整碗湯那張加：`Keep the soup, vegetables and herb exactly as they are.`） |

### 改完自己先看
- 背景放大看是不是全白、沒有灰影。
- 同一組幾張疊起來位置一樣（不一樣也沒關係，程式會依外框對齊，但大小差太多要重改）。
- 菜刀刀頭是圓的；菜瓜布一看就是菜瓜布。

### 2026-12-09 器具第二版（Gemini 改圖）：8 張 ✅ 通過；碗 3 張要再改
- Gemini 沒有只去影子，而是**整組重畫**：鍋子變成圓肚米白陶鍋＋橘色圓環把手、砧板多了吊孔把手、菜刀變圓頭（像奶油刀）、菜瓜布變細孔海綿＋綠色菜瓜布層、碗多了兩個小耳朵。以第二版為準，第一版不用。
- 影子全沒了、背景純白；同一組位置大小完全一樣（碗 3、鍋 3、砧板 2）。
- ✅ 已存 `images/earth/kitchen/`（640×640 透明 webp，不放 SHELL）：`cutting_board`、`cutting_board_dirty`、`knife`、`ladle`、`soup_pot`、`soup_pot_cooking`、`soup_pot_dirty`、`sponge`。
  - 去背：和外框相連的白底＋家長同意的**被圍住的純白洞**（鍋把手洞、砧板和湯杓吊孔，各至少 200 像素、純白）；邊緣內縮 2 像素去白邊。器具本身的米白釉色沒動。
  - 畫布保留原本的方形和位置，換狀態（乾淨↔髒、空↔煮湯）時直接疊圖不會跳。
- ⚠️ 碗 3 張（`bowl_empty`、`bowl_broth`、`bowl_soup`）多了兩個小耳朵，像小鍋子 → 請 Gemini 拿掉耳朵（提示詞見下）。

### 給 Gemini：碗去掉耳朵（第二版碗 3 張）
同一個對話依序改 `bowl_empty` → `bowl_broth` → `bowl_soup`；第二、三張多附上改好的 `bowl_empty`。
```
Edit the attached image. Remove the two small side handles (ears) from the bowl, so it becomes a simple round soup bowl with a smooth rim all the way around. Fill in the bowl wall where the handles were, matching the same terracotta clay color and texture.
Keep everything else exactly the same: bowl shape, size, angle, colors, position in the frame, and the contents inside the bowl.
No shadows at all, pure flat white background (#FFFFFF) edge to edge.
Output: square 1:1, same resolution as the input.
```
第二、三張再加：`Match the bowl shape, size and position of the attached edited empty bowl exactly; only the contents inside differ.`

### 2026-12-09 碗 3 張（去掉耳朵）：✅ 通過（器具 11 張全部完成）
- 第一次請 Gemini 改圖沒改到（耳朵還在），第二次改好：沒耳朵的圓碗，外橘內米白，和鍋子（米白身＋橘把手）一眼分得出來。
- 三張位置大小差 1 像素以內，換狀態不會跳；空碗／只有湯／整碗湯（紅蘿蔔、馬鈴薯、番茄＋香草）正確。
- 已存 `images/earth/kitchen/bowl_empty.webp`、`bowl_broth.webp`、`bowl_soup.webp`（640×640 透明，不放 SHELL）。
- 器具 11 張完成，接下來：食材狀態 6 張（第四節）、小莉新表情（可以不做）。

### 2026-12-09 食材狀態 6 張：4 張 ✅ 通過；番茄 2 張要重生
- 2048×2048 白底、沒有影子。
- ✅ 已存 `images/earth/kitchen/`（640×640 透明，不放 SHELL）：`carrot_diced`、`potato_chunks`、`carrot_cooked`、`potato_cooked`。顏色和超市 `item_carrot`、`item_potato`（削皮後淡黃）對得上；煮熟的馬鈴薯比較黃、有光澤。煮熟紅蘿蔔中間被圍住的白色空隙一起去掉（和把手洞同規則）。
  - 試疊在 `bowl_broth` 湯面上（縮小到碗寬約 1/3）效果自然。
- ⚠️ `tomato_chunks`、`tomato_cooked`：寫實番茄瓣、看得到籽和綠蒂、偏粉紅，和超市黏土風、橘紅色的 `item_tomato` 不像；煮熟的和生的幾乎一樣。→ 重生（提示詞見下）。

### 番茄重生提示詞（2 張）
同一個對話，先生 `tomato_chunks` 再生 `tomato_cooked`。附 `item_tomato`（白底 PNG）；生煮熟那張時另外附 `bowl_broth` 和剛生好的 `tomato_chunks`。

`tomato_chunks`：
```
Cute 3D clay-toy style food illustration, same soft clay style and the same orange-red color as the tomato in the attached image. A small neat pile of about six chunky tomato pieces cut from that tomato: smooth clay surfaces, the inside is a lighter orange-red with just a few tiny simple seed dots, no realistic seeds, no green stem. Centered, viewed from 45 degrees above. Pure flat white background (#FFFFFF), no shadow at all, no text, square 1:1.
```

`tomato_cooked`：
```
Same clay style and color as the attached tomato chunks, but cooked: about six small soft tomato pieces that are a little squished and rounded, slightly darker and glossy, edges softly melted, scattered loosely so the pieces do not touch. Small enough to float on the soup in the attached bowl. Viewed from 45 degrees above. Pure flat white background (#FFFFFF), no shadow at all, no text, square 1:1.
```

### 2026-12-09 番茄 2 張（重生）＋小莉 `xiaoli_hope`：✅ 通過（料理教室美術全部完成）
- `tomato_chunks`：黏土風、橘紅色，和超市 `item_tomato` 一致；籽變成簡單的小圓點、沒有綠蒂。
- `tomato_cooked`：比較深、有光澤、邊緣微微塌軟、散開放，看得出和生的不同。
- 已存 `images/earth/kitchen/tomato_chunks.webp`、`tomato_cooked.webp`（640×640 透明，不放 SHELL）。
- `xiaoli_hope`：和 `xiaoli_smile`、`xiaoli_talk`、`xiaoli_cook` 同一隻（大耳朵＋耳內小毛、白廚師帽、綠圍裙紅蘿蔔貼布、尾巴）；雙手在胸前交握、眉毛微揚、眼睛睜開看玩家、期待的笑。和 `xiaoli_smile`（瞇眼笑）分得出來。
  - 已存 `images/earth/npc/xiaoli_hope.webp`（去背、裁到外框、高 640，比照其他 NPC 圖；不放 SHELL）。
- 料理教室圖：背景 4＋器具 11＋食材 6＋小莉 1＝22 張全部到齊，可以開始做第 78 格（`kitchen.js`）。

## 六、削皮（家長 12-09 追加，5 張，1:1）
共用風格同上（最後加 `no shadow`）。

| 檔名 | 參考圖 | 主體（英文） |
|---|---|---|
| `peeler` | `knife.webp`（`same style and same orange wooden handle as the attached knife`） | `one cute Y-shaped vegetable peeler with a chunky orange wooden handle and a short rounded silver blade bar, lying flat, friendly and safe looking` |
| `potato_peeled` | 超市 `item_potato.webp` | `the SAME potato as the attached image, same shape, same size, same angle, same position in the frame, but fully peeled: smooth pale creamy yellow flesh, no brown skin left` |
| `carrot_peeled` | 超市 `item_carrot.webp` | `the SAME carrot as the attached image, same shape, same size, same angle, same position in the frame, but the green leaves are cut off leaving a flat top, and it is peeled: smooth, slightly brighter orange surface, no green` |
| `potato_peel` | — | `a small loose pile of curly thin brown potato peel strips, cute not gross` |
| `carrot_peel` | — | `a small loose pile of curly thin orange carrot peel strips, cute not gross` |

### 2026-12-09 削皮 5 張：✅ 通過（已存 `images/earth/kitchen/`，640×640 透明，不放 SHELL）
- `carrot_peeled`、`potato_peeled` 和超市原圖疊起來比對，輪廓完全對齊（削皮一條一條疊上去才對得齊）。
- 去白底：與外框相連的白底＋被包住的純白小洞（削皮刀的洞、果皮圈圈中間），和把手洞同類。
- 另外從 `*_cooked.webp` 自動切出單塊存成 `carrot_bits`、`potato_bits`、`tomato_bits`（橫條，位置寫在 `kitchen.js` 的 `BITS`），湯裡的料一塊一塊散開用。

## 七、高湯和調味料（家長 12-10 追加，4 張，1:1）
用在：第 4 步「下鍋」放完蔬菜後加高湯；第 5 步「煮湯」煮好後加鹽和胡椒（糖是干擾選項）。目前遊戲裡用程式畫的替代圖，這 4 張到了就換。
共用風格同上（最後加 `no shadow`）。參考圖都附 `soup_pot.webp`（`same clay style and same size scale as the attached pot`）。

| 檔名 | 主體（英文） |
|---|---|
| `broth` | `one cute small carton of soup broth, cream-colored box with a light brown top and a simple bowl-of-soup picture on the front, no letters` |
| `salt` | `one cute small salt shaker, white rounded body, silver cap with a few holes, a tiny pile of white salt grains next to it, no letters` |
| `pepper` | `one cute small pepper shaker, dark brown rounded body, silver cap with a few holes, a few tiny black pepper grains next to it, no letters` |
| `sugar` | `one cute small sugar jar, white jar with a pink round lid, a few sparkly white sugar cubes next to it, no letters` |

說明：鹽和胡椒的罐子顏色要分得很開（白 vs 深咖啡），孩子不識字也能分；遊戲裡會在圖下方寫「鹽」「胡椒」「糖」。

### 2026-12-10 高湯、鹽、胡椒、糖：✅ 通過（已存 `images/earth/kitchen/`，640×640 透明，不放 SHELL）
- 高湯、鹽、胡椒第一次就通過；糖罐第一版有兩個把手、像湯鍋，重生成玻璃罐＋粉紅蓋＋方糖後通過。
- 只去掉與外框相連的白底；遊戲已換成正式圖（版本 2026.12.10-420）。
