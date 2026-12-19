# 金島新增遊戲型任務：美術提示詞（2026-12-16）

> 依據：`docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md` 第二、三之一、六節。家長 12-16 決定：
> - **礦車轉軌道的軌道由程式畫**（每關換不同岔路），圖只畫地面、礦坑口、礦車、車站、轉轍器。
> - 圖到了再寫程式（不做程式畫的暫代版）。
> - 第 53 格「小齒起床」重玩入口**不用新圖**，已經做好（版本 2026.12.16-482）。
>
> **12-18 進度**：礦車轉軌道的圖已交、審過（礦坑口是斜前方角度，放在畫面最上面可以用，不重畫），已去背放進 `images/gold/`，試玩頁 `#railgame-test` 做好了（版本 2026.12.18-483）。分類寶石 4 張也交了（背景 756×1344 先用；輸送帶拉正透視、裁成可以無縫接），試玩頁 `#gemsort-test` 做好了（版本 2026.12.18-484）。
>
> 兩個任務共 **15 張圖**：礦車轉軌道 11 張、分類寶石 4 張。寶石由程式畫（顏色 × 形狀），不用畫。
>
> **12-19 新增 1 張**：技師的同事「礦工叔叔」（見二之一），守第 48 格。第 30 格的拉桿畫面改用礦車轉軌道的圖做，不用新圖。

## 使用方式
1. 一張只畫一個東西，**圖上不要有任何字**。物品類白底，生好傳給我審查，我只去除與外框相連的白底再接上遊戲；背景是滿版，不去背。
2. **同一組請在同一個對話連續生**，畫風和大小比例比較一致。第 2 張起把第 1 張成品一起上傳當參考，並說 `same style and scale as the attached image`。
3. 第一張背景請附金島地圖 `images/gold/region02.webp`（水晶礦谷）一起上傳，加 `same art style and colors as the attached image`，和金島地圖的畫風一致。
4. 不用重畫的圖：技師（小齒爸爸）`images/gold/technician2.webp`、開場和結尾的 `rail_before.webp`、`rail_after.webp`、側面礦車 `minecart.webp`。

## 共用風格（物品類，每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1
```

## 四種顏色＋形狀（兩個任務共用，不能只靠顏色分辨）
| 代號 | 顏色 | 寶石形狀 | 英文 |
|---|---|---|---|
| red | 紅 | 圓形 | round ruby gems |
| blue | 藍 | 方形 | square-cut blue sapphire gems |
| green | 綠 | 三角形 | triangle-shaped green emerald gems |
| yellow | 黃 | 星星形 | star-shaped yellow topaz gems |

---

## 一、第 30 格：礦車轉軌道（11 張）

**玩法草案（給畫圖參考，寫程式時再細調）**：正上方俯視。礦車一台一台從上面的礦坑口開出來，沿著程式畫的軌道往下跑；孩子點岔路口的轉轍器切換方向，讓每台車開到同色的車站。開錯的車繞一圈回來重來，不扣分。關卡越後面岔路越多、車越快。

> 重點：**全部都是正上方俯視**（像看地圖一樣，不是 45 度），程式會把礦車沿著軌道轉方向。

### 1-1 背景 `rail_game_bg.webp`
直式 9:16（例如 1080×1920），**沒有軌道**，中間大片空地留給程式畫軌道。
```
Cute 3D clay-toy style game background, STRAIGHT TOP-DOWN overhead view looking directly down (like a map, not isometric), a sunny open mining yard on a golden island, flat smooth sandy-brown dirt ground filling almost the whole picture, a few small pebbles and tiny gold nuggets scattered lightly. Only the outer edges are decorated: grey boulders, small gold crystals, a few palm leaves and green grass tufts along the left and right borders. The large central area is a clear, flat, EMPTY ground with no objects, so tracks can be drawn on it later. Soft warm sunlight, gentle shadows. Vertical 9:16 composition. No rails, no tracks, no carts, no buildings, no people, no text, no letters, no numbers.
```
中文：正上方俯視的礦場空地，沙褐色泥土地，只在左右邊緣放石頭、金礦結晶、草和棕櫚葉；**中間大片空地什麼都不要**（程式畫軌道），沒有軌道、礦車、建築、人、字。
> 如果被畫上軌道，補一句：`IMPORTANT: absolutely no railway tracks anywhere, just plain flat ground in the middle.`

### 1-2 礦坑口 `rail_tunnel.webp`
物品類（白底）。
```
[共用風格] A mine tunnel entrance seen from STRAIGHT ABOVE (top-down overhead view): a dark rounded cave opening framed by thick wooden beams and grey rocks, two small glowing lanterns on the sides, the dark opening faces DOWN toward the bottom of the image. Flat top-down perspective like a map icon.
```
中文：正上方看的礦坑口（木樑框、石頭、兩盞小燈），洞口朝下（礦車從這裡開出來）。

### 1-3 礦車 4 張 `rail_cart_red.webp`、`rail_cart_blue.webp`、`rail_cart_green.webp`、`rail_cart_yellow.webp`
物品類（白底）。**四張同一個對話生**，只換寶石顏色和形狀。
```
[共用風格] A small wooden mine cart with dark iron edges seen from STRAIGHT ABOVE (top-down overhead view), the cart is a rounded rectangle pointing UP (front of the cart at the top of the image), four little wheels peeking out at the sides, the cart is FULL of [round ruby gems / square-cut blue sapphire gems / triangle-shaped green emerald gems / star-shaped yellow topaz gems], all gems the same color and same shape, shiny and clearly visible. Flat top-down perspective like a map icon.
```
中文：正上方看的小木頭礦車（車頭朝上），裝滿一種顏色、一種形狀的寶石：紅色圓形／藍色方形／綠色三角形／黃色星星形。
> 第 2 張起附第 1 張，加 `same cart, same size and angle, only change the gems to ...`。

### 1-4 車站 4 張 `rail_station_red.webp`、`rail_station_blue.webp`、`rail_station_green.webp`、`rail_station_yellow.webp`
物品類（白底）。**四張同一個對話生**。
```
[共用風格] A tiny mine station seen from STRAIGHT ABOVE (top-down overhead view): a small square wooden loading platform with a [red / blue / green / yellow] roof canopy, and on the roof one big shiny [round ruby / square sapphire / triangle emerald / star-shaped topaz] gem emblem, the same color as the roof. A short wooden buffer stop at the TOP edge of the platform where a cart would stop. Flat top-down perspective like a map icon.
```
中文：正上方看的小車站（木頭月台＋彩色屋頂），屋頂上有一顆大寶石標誌，顏色、形狀和礦車一樣；月台上緣有擋車木樁。

### 1-5 轉轍器 2 張 `rail_switch_left.webp`、`rail_switch_right.webp`
物品類（白底）。同一個對話生。
```
[共用風格] A railway switch lever seen from STRAIGHT ABOVE (top-down overhead view): a small round iron base plate with bolts and a short thick lever with a bright red rounded handle, the lever is tilted to the [LEFT / RIGHT]. A little glowing yellow arrow-shaped light on the base pointing [LEFT / RIGHT]. Flat top-down perspective like a map icon.
```
中文：正上方看的轉轍器（圓形鐵底座＋紅色握把），左邊一張拉桿倒向左、右邊一張倒向右，底座上有黃色小燈箭頭指同一邊。

---

## 二、第 48 格：分類寶石（4 張）

**玩法草案**：水晶洞裡，寶石放在輸送帶上從左往右跑；孩子在寶石掉下去前，把它拖到（或點寶石再點）對的礦車。規則越來越難：看顏色 → 看形狀 → 兩個一起看（例如「紅色又是圓的」）。寶石、規則標示由程式畫。

> 重點：這裡是**正面平視**（看得到輸送帶的側面和礦車的正面），和第 30 格的俯視不同。

### 2-1 背景 `gem_sort_bg.webp`
直式 9:16（例如 1080×1920）。附 `images/gold/region02.webp` 當參考（地圖左邊的藍水晶洞）。
```
Cute 3D clay-toy style game background, inside a cozy glowing blue crystal cave on a golden island, STRAIGHT-ON FRONT VIEW at eye level, soft rounded rock walls, many sparkling blue and purple crystal clusters on the walls and ceiling, warm wooden support beams, two small hanging lanterns giving warm light. The middle band of the picture (around 35%–50% height) is an empty horizontal space where a conveyor belt will be placed later; the lower part (55%–90% height) is a flat smooth cave floor, clear and EMPTY, where carts will be placed later. Vertical 9:16 composition, evenly lit, calm and magical. No conveyor belt, no carts, no gems on the floor, no people, no text, no letters, no numbers.
```
中文：藍水晶洞裡面，正面平視；牆上、洞頂有閃亮的藍紫水晶、木樑、兩盞小燈。**中間偏上留一條橫的空位**（放輸送帶）、**下半部是平坦的空地**（放礦車）；不要輸送帶、礦車、寶石、人、字。

### 2-2 輸送帶 `gem_belt.webp`
橫的長條 4:1（例如 1600×400），白底，**左右兩端要能無縫接起來**（程式會左右重複、讓它動起來）。
```
Cute 3D clay-toy style game asset, a long horizontal conveyor belt seen from the FRONT at eye level, slightly from above so the dark rubber belt top surface is visible, sturdy wooden and iron frame with round rollers along the side, simple repeating pattern, SEAMLESS horizontally tileable (left and right edges match perfectly), no ends and no machines at the edges. Plain white background, wide 4:1 composition, no text, no letters, no numbers.
```
中文：正面看的長條輸送帶（看得到上面的黑色皮帶、側面的木框和滾輪），左右兩端可以無縫接起來，兩端不要有機器。

### 2-3 收集礦車 `gem_cart.webp`
物品類（白底）。
```
[共用風格] An EMPTY wooden mine cart with dark iron edges and four round wheels, seen from the FRONT at eye level, slightly from above so the empty inside of the cart is visible, sitting on a short piece of rail. The cart is completely empty, ready to be filled.
```
中文：正面看的空礦車（看得到裡面是空的），下面一小段軌道。（程式放 3 台，寶石分進去會疊在車裡）

### 2-4 標示牌 `gem_sign.webp`
物品類（白底）。
```
[共用風格] A small blank wooden sign board on a short wooden post, rounded corners, light wood color with a cream-colored empty center panel, completely blank with nothing written or drawn on it.
```
中文：空白的小木頭標示牌（中間奶油色空白），插在礦車上方；程式在上面畫這台車要收的顏色、形狀。

---

## 二之一、技師的同事：礦工叔叔（1 張，家長 12-19 新增）

守在第 48 格水晶礦谷的藍水晶洞口，負責寶石分類；技師把孩子介紹給他。名字「**大石叔叔**」（家長 12-19 定；小齒爸爸叫「齒輪叔叔」）。

### `miner.webp`
請**附上技師圖 `images/gold/technician2.webp` 一起上傳**當畫風參考。
```
A tall, gentle, friendly miner uncle character, the same clay-toy 3D art style and proportions as the attached technician image, but a different person: taller and broader with a big kind build, a round friendly face with rosy cheeks, a short neat dark-brown beard, warm smiling eyes. Wearing a yellow miner's hard hat with a small round headlamp on the front, a moss-green long-sleeve work shirt with rolled sleeves, a brown leather work vest with pockets, dark brown work trousers, sturdy boots. One hand resting on a wooden-handled pickaxe standing on the ground beside him, the other hand holding up a small sparkling blue crystal and smiling at it. Full body, standing, facing front slightly to the left, centered with margin. Plain white background, no shadow, no text, no logos. Vertical portrait about 1:2 proportion.
```
中文：高大溫和的礦工叔叔，畫風和技師一樣但不是同一個人：比技師高、壯，圓臉紅臉頰、短短的深棕色鬍子、笑瞇瞇。黃色礦工安全帽（前面有小頭燈）、苔綠色長袖工作服（袖子捲起來）、棕色皮背心、深棕褲子、工作靴。一手扶著立在地上的十字鎬，一手拿著一小顆發亮的藍水晶微笑看著。全身、正面稍微朝左、白底、不要影子。

> 衣服顏色刻意和技師（藍色吊帶褲）錯開：綠衣服＋黃帽子，地圖上一眼分得出是兩個人。

## 三、交圖後我會做的事
1. 審圖：大小、角度一致；物品圖只去除與外框相連的白底（先回報）。
2. 檔案放 `images/gold/`（金島的圖可以放進 `sw.js` 的 `SHELL`）。
3. 先做家長試玩頁（`#railgame-test`、`#gemsort-test`），確認好玩、難度適合再接上地圖：
   - 第 30 格「礦車轉轍」升級成遊戲：已經過了第 30 格的存檔不重跑劇情；經過時照逐格重玩規則問要不要玩。
   - 第 48 格新增「分類寶石」：走到就停，完成 ⭐3；之後照逐格重玩規則（⭐3 或 🪙6）。
4. 關卡數、速度、規則順序在試玩頁給家長調。
