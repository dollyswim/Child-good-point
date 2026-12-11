# 土島餐廳美術提示詞（第 95 格開幕準備＋試營運；第 100 格正式開幕也會用；2026-12-11）

> 規格：`docs/earth/EARTH_RESTAURANT_SPEC.md`（家長 12-10 審第 1 輪）。
> 畫面做法跟料理教室一樣：背景是空的，桌椅、餐具、招牌、客人一張一張畫，由程式疊上去。
> 虛線、影子、打勾、訂單卡、招牌上的字、關燈變暗、椅子歪掉都由程式做，**圖上不要有任何字**。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。生好傳給我審查，我只去除與外框相連的白底再接上遊戲；背景是滿版，不去背。
2. **同一組請在同一個對話連續生**（背景 1 張、家具和餐具一組、菜色一組、客人一組）。第 2 張起把第 1 張成品一起上傳，加 `same style and scale as the attached image`。
3. 不用重畫、直接沿用的圖：
   - 湯碗：料理教室的 `bowl_empty`（空碗、吃完的碗）、`bowl_soup`（盛好的蔬菜湯；也當「土島田園蔬菜湯」菜卡）。
   - 最後檢查的「地上有果皮」：沿用 `carrot_peel`。「椅子歪了」程式把椅子轉歪，「燈沒開」程式把畫面調暗，都不用新圖。
   - 桌上的湯漬：程式畫。
   - 廚房：沿用料理教室的 4 張背景。
4. 背景第 1 張附料理教室的 `kitchen_bg.webp`，加 `same art style, wall and wood colors as the attached image`。

## 共用風格（物品類，每張貼在最前面；同料理教室）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1
```

---

## 一、餐廳用餐區背景（1 張）`resto_bg.webp`
直式 4:5（例如 1080×1350），**不要人物、不要桌椅、不要餐具、不要文字**。正面看進去、稍微往下看，地板要露出一大片，給孩子擺桌椅。

```
Cute 3D clay-toy style game background, interior of a small cozy half-underground earth-sheltered house restaurant (a hobbit-like house with a grass roof) in a desert oasis town. STRAIGHT-ON FRONT VIEW, eye level looking slightly down so a large area of the floor is visible, symmetrical, flat orthographic look. Curved terracotta adobe walls and a gently arched ceiling with wooden beams, warm wooden plank floor. Vertical 4:5 composition.
On the back wall: two round windows showing green grass and blue sky outside. On the RIGHT side of the back wall: a round-top wooden front door, with a clear EMPTY space on the wall just above the door (for a sign to be hung later). On the LEFT side of the back wall: an EMPTY dark green chalkboard menu board in a wooden frame. Along the LEFT wall: a low wooden open cupboard with two EMPTY shelves. From the ceiling in the middle: one warm round pendant lamp, switched on.
The whole floor in the middle and front is a clear EMPTY open space. No tables, no chairs, no dishes, no food, no people, no sign, no text, no letters, no numbers.
```
中文：半地下覆土小屋（屋頂長草）裡的小餐廳，正面看進去、稍微往下看，地板露出一大片。
- 後牆：兩個圓窗（看得到草和藍天）；右邊一扇圓頂木門，**門上方的牆空著**（之後掛招牌）；左邊一塊**空的**綠色黑板菜單板。
- 左牆：一個矮的木頭開放櫃，兩層**空的**層板（放餐具）。
- 天花板中間：一盞暖色吊燈（開著）。
- 地板中間和前面全部空著（擺桌椅）。

> 如果被畫上桌椅或餐具，補一句：`IMPORTANT: the floor, the shelves and the menu board are completely empty.`

---

## 二、家具、餐具、招牌（5 張，1:1）
共用風格貼在最前面。第 1 張附 `resto_bg.webp`，加 `same wood colors as the attached image`。

| 檔名 | 主體（英文） | 中文（用在哪裡） |
|---|---|---|
| `resto_table` | `one small round wooden dining table with one thick center leg, simple and sturdy, empty tabletop` | 桌子（第 1 項擺桌椅；試營運客人坐這張） |
| `resto_chair` | `one cute small wooden chair with a rounded back and a cream seat cushion, facing right, side 3/4 view` | 椅子（2 張用同一張圖，程式左右翻；「椅子歪了」程式轉歪） |
| `resto_spoon` | `one cute wooden soup spoon with a round scoop, lying flat` | 湯匙（第 2 項擺餐具，2 支） |
| `resto_napkin` | `one neatly folded cream cloth napkin with a thin terracotta stripe` | 餐巾（第 2 項擺餐具，2 條） |
| `resto_sign` | `one blank wooden hanging shop sign board, a wide rounded rectangle with a smooth light wood surface left completely EMPTY for words, two short ropes on top for hanging, small green leaves decorating one corner, front view` | 招牌（第 6 項掛到門上方；店名由程式寫上去） |

> 招牌一定要**空白**，字由程式寫，之後要改店名也方便。如果被寫上字，補一句：`the sign surface is completely blank, no letters, no symbols`。

---

## 三、菜色 4 張（菜單板的菜卡，1:1）
用在第 5 項「設定開幕菜單」：5 張菜卡裡只有蔬菜湯（沿用 `bowl_soup`）做得出來，另外 4 道是第 97 格四島之旅要找的特殊食材做的菜，菜卡會先灰掉。第 1 張附 `bowl_soup.webp`，加 `same style and size scale as the attached bowl of soup`。

| 檔名 | 主體（英文） | 中文 |
|---|---|---|
| `dish_stone_bbq` | `sizzling grilled meat slices and colorful vegetable skewers on a flat dark volcanic stone slab, a few tiny glowing ember dots under the slab, appetizing` | 火燒石板烤肉（火島火山岩板） |
| `dish_takoyaki` | `six round golden takoyaki octopus balls on a small wooden boat-shaped plate, topped with sauce drizzle and green seaweed flakes, one tiny octopus tentacle peeking out` | 深海章魚燒（水島章魚） |
| `dish_hazelnut_cake` | `one round layered cream cake topped with whole roasted hazelnuts and a drizzle of caramel, one slice cut out showing the layers, on a small plate` | 森林榛果蛋糕（木島榛果） |
| `dish_bubble_tea` | `one tall clear cup of milk tea with shiny GOLDEN tapioca pearls at the bottom, a sealed lid and a thick striped straw` | 黃金珍珠奶茶（金島紅茶包和黃金珍珠；家長 12-10：改在餐廳做） |

> 4 張大小要差不多（菜卡是同樣大的格子）。

---

## 四、客人坐著（2 張，1:1）
試營運時尼尼坐在桌子左邊、阿翔坐右邊，**兩個人面對面**。只畫人和椅子，桌子由程式疊在前面，所以手臂可以放在前方桌面的高度（桌子會擋住腿）。

### 共用風格（角色類）
```
Cute chibi 3D character, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm pastel colors, children's mobile game, full body, sitting on a small wooden chair with a rounded back and a cream seat cushion, side 3/4 view, both hands resting forward at table height as if at a dining table (no table drawn), happy smiling expression, no text, no letters, plain white background, square 1:1
```

| 檔名 | 主體（英文） | 參考圖 | 中文 |
|---|---|---|---|
| `nini_sit` | `the attached desert fennec fox kid character (same face, same huge ears, same goggles and scarf), facing RIGHT, holding a small wooden spoon, excited` | 上傳 `images/earth/npc/nini_happy.webp` | 尼尼坐左邊，面向右 |
| `axiang_sit` | `the attached pilot character (same face, same outfit and pilot cap), facing LEFT, relaxed friendly smile` | 上傳 `images/gold/pilot2.webp` | 阿翔坐右邊，面向左 |

> 椅子請跟 `resto_chair` 一樣（上傳它，加 `same chair as the attached image`）；第 2 張附第 1 張，加 `same style and size scale as the attached image`。

---

## 總表（12 張）
| 組 | 檔名 |
|---|---|
| 背景 | `resto_bg` |
| 家具、餐具、招牌 | `resto_table`、`resto_chair`、`resto_spoon`、`resto_napkin`、`resto_sign` |
| 菜色 | `dish_stone_bbq`、`dish_takoyaki`、`dish_hazelnut_cake`、`dish_bubble_tea` |
| 客人 | `nini_sit`、`axiang_sit` |

規格原本估 17～19 張；改成沿用料理教室的碗、果皮，椅子歪掉、關燈、湯漬由程式做，所以只要 12 張。
