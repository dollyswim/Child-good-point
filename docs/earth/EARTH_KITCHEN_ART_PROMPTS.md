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
```
Cute 3D clay-toy style game background, interior of a small cozy cooking classroom kitchen in a desert oasis town, fixed 45-degree isometric top-down view, warm terracotta adobe walls, sandy tiled floor, wooden beams, rounded clay shapes, terracotta pottery accents, a window showing a red tiled roof and green plants outside, soft warm daylight. Vertical 4:5 composition. The kitchen has SIX clearly separated work areas, all COMPLETELY EMPTY:
1. top-left: a rounded cream refrigerator with its door open, showing empty white shelves inside, next to a wooden pantry shelf with empty woven baskets;
2. top-right: a wooden wall rack with a row of empty hooks and one empty shelf (for tools to hang back in place);
3. middle-left: a sink area with a curved faucet and an empty basin;
4. middle: a long wooden prep counter with a clear empty work surface;
5. middle-right: a small stove with two empty round burners, no pots on it;
6. bottom: a serving counter with an empty surface, and at the bottom-left a round wooden dining table with four little stools.
All counters, shelves and the stove must be clearly visible, evenly lit and EMPTY, with a clear walking space in the middle. No people, no pots, no pans, no knives, no food, no dishes, no text, no letters, no numbers.
```
中文：綠洲小鎮的溫馨料理教室，45 度斜上方俯瞰，紅土牆、沙色地磚、窗外看得到紅屋頂。6 區全部是**空的**：
1. 左上：門打開的冰箱（空層板）＋木頭食材櫃（空籃子）
2. 右上：掛工具的木架（一排空掛勾＋一層空板子，給清潔歸位用）
3. 左中：水槽（彎彎的水龍頭、空水槽）
4. 中間：長長的木頭備料檯（檯面空的）
5. 右中：小瓦斯爐（兩個空爐口、沒有鍋子）
6. 下方：出餐檯；左下：圓木桌＋4 張小凳子（結尾大家一起喝湯）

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
| `zoom_sink` | `A wide rounded sink basin set into a wooden counter, seen from the front and slightly above so the EMPTY inside of the basin is clearly visible, a cute curved faucet with a round handle above it, a little empty wooden drying rack on the right side of the counter.` | 水槽：洗菜（第 2 步）、洗鍋子和砧板（第 7 步） |
| `zoom_prep` | `A long wooden prep counter seen from the front and slightly above, a large EMPTY smooth work surface in the middle. On the wall above the counter: a wooden rack with FOUR empty hooks evenly spaced in a row, and below it one empty wooden shelf, so tools can be hung back in fixed places.` | 備料檯：放食材（第 1 步）、切菜（第 3 步）、盛湯（第 6 步）、工具歸位（第 7 步） |
| `zoom_stove` | `A cute small clay stove seen from the front and slightly above, ONE large round EMPTY burner in the center of the stove top, two round control knobs on the front panel, a little empty space on each side of the stove top.` | 瓦斯爐：下鍋、煮湯（第 4、5 步）；火焰由程式畫 |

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
（還沒有）
