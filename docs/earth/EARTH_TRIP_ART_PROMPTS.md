# 土島第 97 格四島之旅美術提示詞（2026-12-12 起，一批一批補）

> 規格：`docs/earth/EARTH_TRIP_FINALE_SPEC.md`。每天做到時才補那一天的圖。
> 圖上**不要有任何字**；清單、打勾、卡片都由程式做。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。生好傳給我審查，我只去除與外框相連的白底再接上遊戲。
2. **同一組請在同一個對話連續生**。第 2 張起把第 1 張成品一起上傳，加 `same style and scale as the attached image`。
3. 第 1 張附火島現有的 `images/fire/items/volcanic_rock.webp`（有洞的火山石，娃娃機裡會擺在一起），加 `same art style, colors and lighting as the attached image`。

## 共用風格（物品類，每張貼在最前面；同火島娃娃機的零件、石頭）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, no shadow on the ground.
```

---

## 第 1 天｜火島：火山岩板（3 張）
娃娃機的空地上會同時出現：平平的岩板 ×3（要夾的）、裂開的岩板、有洞的火山石（沿用 `volcanic_rock`）、圓石頭（沿用 `round_stone`）。孩子要一眼看出「平平整整、沒有洞、沒有裂痕」的才是烤肉用的岩板。
現在用的是程式畫的暫代圖（`slab_flat_v0`、`slab_cracked_v0`）；正式圖到了用新檔名 `slab_flat.webp`、`slab_cracked.webp`。

### 1. 平平的火山岩板 `slab_flat`（1:1）
```
A flat rectangular slab of dark grey volcanic basalt stone for grilling meat, about as thick as a finger, with smooth flat top surface and slightly rounded corners, tiny subtle mineral speckles, NO holes, NO cracks, clean and sturdy-looking, seen from a slight 3/4 top-down angle so both the flat top and the thin side edge are visible.
```
中文：烤肉用的深灰色火山岩石板，長方形、大約一根手指厚，上面平平整整、角稍微圓，有一點點礦物小斑點；**沒有洞、沒有裂痕**；斜上方看，看得到平平的上面和薄薄的側邊。

### 2. 裂開的火山岩板 `slab_cracked`（1:1）
**附第 1 張成品**，加 `same slab, same size, color and angle as the attached image`：
```
The SAME flat dark grey volcanic basalt slab as the attached image, but with one big jagged crack running across the whole slab from one edge to the other, the two halves slightly separated and one small chipped corner broken off, clearly broken and not safe to use.
```
中文：跟第 1 張**同一塊**岩板（大小、顏色、角度一樣），但有一條大大的鋸齒狀裂痕從一邊裂到另一邊，兩半稍微分開，一個角缺了一小塊——一看就知道是壞的。

> 如果畫成很厚的石塊：補 `IMPORTANT: it is a THIN flat slab like a tile, not a thick rock.`

### 3. 娃娃機背景：火山腳下的岩漿原 `lava_claw_bg`（直式 4:5，例如 1080×1350；完整場景，不是白底）
> 家長 12-12：火山岩板要在靠近火山和岩漿的地方找到，不要沿用火島田地。
> **請附火島現有的 `images/fire/task/field_claw.webp` 當構圖參考**，加 `same camera angle, same composition and layout as the attached image, but a completely different place`。
> 版面一定要跟原本的田地圖一樣，程式才能沿用同一套位置：
> - 畫面**上方約 1/3**：遠景（火山、岩漿）。
> - 畫面**中段到下方（約 40%～80% 高）**：一大片平坦、可以撒岩板的空地，不要放大東西、**不要有岩漿**（岩板會撒在這裡）。
> - **右下角**：一條通往空地邊緣的石子小路（之後要停裝載車）。

```
Matte clay-textured 3D children's game scene, portrait view looking forward from slightly above the ground, with depth, same camera angle and layout as the attached image. Far at the top: a big friendly volcano gently puffing orange-red glow and a soft grey plume, with a bright orange lava river flowing slowly down its side and across the far background from left to right, glowing warmly, clearly far away behind a low ridge of black rocks. Middle and lower half: a large FLAT open plain of cooled dark grey and black volcanic ground (hardened lava rock, smooth and walkable) with a few small cracks glowing faint orange only near the far edges, a few tiny pebbles and small steam puffs; keep the middle and lower part completely open with NO lava, NO big rocks, NO objects (stone slabs will be placed there later). A small gravel path at the bottom right leading to the edge of the plain (a truck will park there later). Warm orange-and-purple dusk lighting, cozy and safe-looking, not scary. No characters, no machines, no vehicles, no stone slabs, no text, no letters, no numbers. Portrait 1080x1350.
```
中文：
- 跟原本田地圖**一樣的角度和構圖**，但換成火山腳下。
- **上方遠處**：一座可愛的大火山，冒著橘紅色的光和灰色的煙；一條明亮的橘色岩漿河從山腰慢慢流下來，從左到右橫過遠景，前面隔著一排低低的黑色岩石，看得出**離得很遠**。
- **中段到下方**：一大片平平的、已經冷掉的深灰黑色火山岩地面（可以走），只有靠遠處邊緣有幾條發出淡淡橘光的裂縫、幾顆小碎石、幾小團蒸氣；**中間和下面完全空著，不要岩漿、不要大石頭**（之後在這裡撒岩板）。
- **右下角**：一條石子小路通到空地邊緣（停裝載車）。
- 溫暖的橘紫色黃昏光線，看起來安全、不可怕。沒有人物、機器、車子、岩板、文字。

> 如果岩漿流到下半部：補 `IMPORTANT: the lava is ONLY far away at the top; the whole lower half is cooled solid black ground with no lava.`
> 如果畫得太暗太可怕：補 `bright, cheerful, child-friendly colors`。
> 收到後我會確認岩板撒的範圍、裝載車的位置對不對，再改 `js/fire.js` 讓夾岩板版用這張（火島原本的娃娃機、無人機照舊用田地圖）。
