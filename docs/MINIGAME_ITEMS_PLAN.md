# 小遊戲道具補齊：6 個新道具規格與美術提示詞

> 家長 2026-12-24 決定：**每個小遊戲各 1 個「多玩一局」道具**；**神祕寶箱只開出孩子用得到的小遊戲道具**。
> 狀態：**版本 537 已做好**（6 張圖 12-25 審查通過，`images/items/<代碼>.webp`）。程式：`js/game.js` 的 `EXTRA_GAMES`（有 `tile` 的要先解鎖）、`extraGameLock`、`gameItemReady`、`MYSTERY_GAME_WEIGHT`。

## 1. 現況（2026-12-24 清點，版本 536）
13 個小遊戲：抓住星星（星星呼喚）、落葉找松果（松果躲躲）、珊瑚灣撈魚趣（泡泡網）、熔岩跳跳路（熔岩跳鞋）、快手補貨和忙碌午餐（萊莫的購物籃，二選一，維持不變）都已有道具；飛行學院用飛行學員證（每天多飛 1 次、不販賣，維持不變）。缺下面 6 個。

## 2. 新道具
| 代碼 | 道具（暫定名稱） | 馬上玩一局 | 解鎖（完成該格劇情後） |
|---|---|---|---|
| `railLever` | 🎛️ 彩色轉轍桿 | 金島・礦車轉軌道 | 第 30 格 |
| `gemPouch` | 💎 寶石小布袋 | 金島・分類寶石 | 第 48 格 |
| `birdWhistle` | 🐦 啄木鳥哨子 | 木島・啄木鳥幫樹抓蟲 | 第 20 格 |
| `chorusBaton` | 🎵 小精靈指揮棒 | 木島・森林合唱團 | 第 50 格 |
| `woodKit` | 🪵 樹屋積木箱 | 木島・疊木頭蓋樹屋 | 第 59 格 |
| `trainTicket` | 🎫 隧道快車車票 | 火島・火山隧道快車 | 第 80 格（或家長設定先解鎖） |

## 3. 規則（比照現有道具）
- 寶物商店 50 點（照家庭點數尺度換算），算進每週 3 件、同款持有 2 件的限制。
- 額外一局：不占每天 1 次小遊戲，每種道具每天最多用 1 個；家長「冒險上限」設定各加一行。
- 給的星星和寶箱、一般／王者挑戰的選擇，都照那個遊戲原本的規則。
- 還沒解鎖的遊戲：商店看得到但變灰，寫「完成第 N 格後才能買」；解鎖後在任何一座島都能用。
- **神祕寶箱**：這 6 個和萊莫的購物籃，解鎖後才會開出（購物籃：快手補貨、忙碌午餐至少解鎖一個）。星星呼喚、松果躲躲、泡泡網、熔岩跳鞋不用解鎖就能玩，照舊。
- **寶箱機率（建議值）**：小遊戲道具合起來的權重固定：土島還沒開放時 200（原本就是 4 個 × 50）、開放後 250，由孩子用得到的平分。這樣道具變多也不會稀釋好運金牌、飛行翼、傳送門的機率。
- 存檔：`BAG_KEYS`、`DEFAULT_LIMITS` 加 6 個代碼，舊存檔補 0／預設 1。

## 4. 美術共同規格
- 每張 1024×1024，一張一個道具，置中、四周留約 8%。交件 `art_inbox/items/`，檔名照代碼（例如 `railLever.png`）；進遊戲後是 `images/items/<代碼>.webp`（256×256，不放 `SHELL`）。
- 透明背景最好；不行就純白背景，**不要影子、地面、光暈、閃光**。不要文字、數字、人物、手。
- 畫風參考圖：`images/items/airplane.webp`、`images/earth/market/basket.webp`。
- 不要畫成小小職人的工具（礦燈、寶石放大鏡、工具腰帶），避免孩子搞混。

## 5. 提示詞

### 1. `railLever` 🎛️ 彩色轉轍桿（金島・礦車轉軌道）
中文：黏土 3D 可愛風，一支兒童玩具感的礦車轉轍器拉桿：圓圓的木頭底座包著金色金屬邊，中間一支粗短的銀色拉桿，頂端是大大的紅色圓球握把；底座前方有一小段分岔的迷你軌道，兩個岔口各有一個小圓牌，一個藍色、一個黃色。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: a toy-like railway switch lever: a rounded wooden base trimmed with golden metal, one short thick silver lever with a big round red ball handle, and in front of the base a tiny piece of forked mine-cart track with one small blank blue disc and one small blank yellow disc at the two branches. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```

### 2. `gemPouch` 💎 寶石小布袋（金島・分類寶石）
中文：黏土 3D 可愛風，一個胖胖的紫色絨布小束口袋，金色繩子打開著，袋口露出四顆圓潤的寶石（紅、藍、綠、黃，切面清楚），袋子正面縫一個小小的金色齒輪。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: a chubby purple velvet drawstring pouch, its golden cord loosened and the top open, four rounded faceted gems (red, blue, green, yellow) peeking out, and a tiny golden gear sewn on the front. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```

### 3. `birdWhistle` 🐦 啄木鳥哨子（木島・啄木鳥幫樹抓蟲）
中文：黏土 3D 可愛風，一個木頭做的小鳥造型哨子：圓滾滾的啄木鳥身體、紅色冠羽、黃色尖嘴、白肚子，尾巴是吹嘴，背上有一個哨孔，脖子繫一條綠色掛繩。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: a wooden bird-shaped whistle: a round chubby woodpecker body with a red crest, a pointed yellow beak and a white belly, the tail shaped as the mouthpiece, one whistle hole on its back, and a green neck cord attached. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```

### 4. `chorusBaton` 🎵 小精靈指揮棒（木島・森林合唱團）
中文：黏土 3D 可愛風，一支胖胖的木頭指揮棒，尖端是一朵小小的黃色花，握把纏著綠色藤蔓和兩片嫩葉，握把底部掛著一個金色小鈴鐺；斜斜擺放。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: a chubby wooden conductor's baton placed diagonally, with a small yellow flower on its tip, a green vine and two fresh leaves wrapped around the handle, and a tiny golden bell hanging from the end of the handle. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```

### 5. `woodKit` 🪵 樹屋積木箱（木島・疊木頭蓋樹屋）
中文：黏土 3D 可愛風，一個打開的小木箱，箱子裡整齊放著圓木、方木塊和一片三角形紅屋頂，最上面露出一座迷你小樹屋模型的屋頂和圓窗，箱子前面有一片綠葉標誌。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: a small open wooden crate filled with short round logs, square wooden blocks and a red triangular roof piece, the roof and round window of a miniature treehouse model peeking out on top, and a green leaf emblem on the front of the crate. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```

### 6. `trainTicket` 🎫 隧道快車車票（火島・火山隧道快車）
中文：黏土 3D 可愛風，一張厚厚的大張紅橘色車票，邊緣有圓齒缺口和金色細邊，票面只有凸起的圖案：左邊一座圓圓的小火山、右邊一輛可愛的紅色小火車頭，角落打一個圓孔；車票微微彎曲立著。斜前方 3/4 視角，沒有影子和地面，透明或純白背景，不要文字。
```text
Clay 3D cute style, matching a children's mobile game item icon: one thick oversized red-orange train ticket with scalloped notched edges and a thin golden border, showing only raised pictures: a small rounded volcano on the left and a cute red locomotive on the right, one punched round hole in a corner, the ticket standing slightly curved. Rounded chunky shapes, soft studio lighting, bright cheerful colors, clean silhouette readable at small size. Three-quarter front view, single object group, centered, about 8% empty margin. No shadow, no ground, no glow, no sparkles. No text, no letters, no numbers, no people, no hands. Transparent background (or plain pure white if transparency is not possible). Square 1024x1024.
```
