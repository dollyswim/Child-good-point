# 木島新增遊戲型任務：美術提示詞（2026-12-18）

> 依據：`docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md` 第三、三之一、六節。家長 12-15 決定：先給提示詞，**圖到了再寫程式**（不做程式畫的暫代版）；森林合唱團的聲音用程式合成，靜音時靠動物跳一下＋發光。
>
> 三個任務共 **23 張**（家長 12-18：蟲 2 種就好、地圖上要放新樹屋）：
> - 啄木鳥抓蟲 8 張
> - 森林合唱團 7 張
> - 疊木頭蓋樹屋 8 張
>
> 圖放 `images/wood/games/`。木島的圖**不放 `SHELL`**，第一次玩到才下載。

## 使用方式
1. 一張只畫一個東西，**圖上不要有任何字**。物品類用白底，生好傳給我審查；我只去除和外框相連的白底（加上被圍住的白色小縫），再接上遊戲。背景是滿版，不去背。
2. **同一組請在同一個對話連續生**，畫風、大小比例比較一致。第 2 張起，把第 1 張成品一起上傳當參考，並加 `same style and scale as the attached image`。
3. 背景請附上那一格所在的木島地圖一起上傳，並加 `same art style and colors as the attached image`：
   - 第 20 格：`images/wood/region01.webp`（森林入口）
   - 第 50 格：`images/wood/region02.webp`（藤蔓吊橋）
   - 第 59 格：`images/wood/region03.webp`（樹屋村）
4. 動物的造型可以附上 `images/wood/leaf_squirrel.webp`（小紅松鼠）當參考，和木島現有的動物一致。
5. 不用重畫的圖：
   - 森林小精靈 `images/wood/elf.webp`：當導遊和合唱團指揮。
   - 小紅松鼠 `images/wood/leaf_squirrel.webp`：樹屋蓋好後「住進去」的那隻。

## 共用風格（物品類，每張貼在最前面）
```
Cute chibi 3D game asset, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1
```

## 共用風格（背景，每張貼在最前面）
```
Cute 3D clay-toy style children's mobile game background, bright warm sunny forest, soft rounded shapes, gentle shadows, vertical 9:16 composition (1080 x 1920), full picture with no white background, no characters, no text, no letters, no numbers
```

---

## 一、第 20 格：啄木鳥幫樹抓蟲（8 張）

**玩法草案（給畫圖參考，寫程式時再細調）**：
- 正面看一棵大樹的樹幹，上面有 6～9 個樹洞。蟲會從洞裡探出頭，孩子點蟲，啄木鳥飛過去啄掉。
- 偶爾冒出小鳥寶寶或松鼠，**不能啄**；點到了只給提示，不扣分。

> 重點：**樹洞由程式放**（位置要每關自己排），所以背景只畫光滑的樹皮，不要畫洞。探頭的動物只畫**上半身**（從洞口探出來的樣子），程式會把洞口以下遮住。

### 1-1 背景 `wp_bg.webp`
直式 9:16。
```
[背景共用風格] A huge friendly old tree trunk seen from the FRONT, filling the middle of the picture from top to bottom, warm brown bark with soft rounded grooves, the trunk surface in the middle area is smooth and EMPTY (no holes, no knots, no branches, no mushrooms on it). A little green moss and a few leaves only at the left and right edges, sunny forest and soft green bushes behind the trunk at both sides, a patch of grass and small flowers at the very bottom.
```
中文：正面看的一棵大老樹，樹幹從上到下填滿畫面中間，暖棕色樹皮、圓圓的紋路。**樹幹中間光滑、空的**（不要洞、樹瘤、樹枝、香菇），只在左右邊緣有一點青苔和葉子；樹後面是陽光森林，最下面有草和小花。
> 如果被畫上樹洞，補一句：`IMPORTANT: absolutely no holes on the trunk, smooth bark only.`

### 1-2 樹洞 `wp_hole.webp`
物品類（白底）。
```
[物品共用風格] A single round tree hole seen from the FRONT, a dark deep oval opening with a thick rounded bark rim around it, warm brown bark, the inside is very dark brown, like a little doorway in a tree trunk. Only the hole and its bark rim, no tree around it.
```
中文：正面看的一個圓樹洞：深色橢圓洞口、外圈一圈厚厚的樹皮邊，裡面很暗。只畫洞和洞口那圈樹皮。

### 1-3 啄木鳥 2 張 `wp_bird_idle.webp`、`wp_bird_peck.webp`
物品類（白底）。**兩張同一個對話生**，同一隻鳥、同樣大小。
```
[物品共用風格] A cute chubby little woodpecker seen from the SIDE, facing RIGHT, clinging to an invisible vertical tree trunk with its feet and stiff tail, red cap on its head, black and white wings, cream belly, big friendly eyes. [IDLE: head up, beak closed, looking around happily / PECKING: head and body leaning forward, beak striking forward, eyes squeezed shut, tiny motion lines behind the head]
```
中文：側面看的一隻圓胖啄木鳥（面向右），用腳和尾巴抓在看不見的直立樹幹上；紅帽子、黑白翅膀、奶油色肚子。
- `idle`：抬頭張望、嘴巴閉著。
- `peck`：往前啄、眼睛瞇起、頭後面有小小的動作線。
> 第 2 張附第 1 張，加 `same woodpecker, same size and angle, only change the pose to pecking`。

### 1-4 蟲 2 張 `wp_bug_caterpillar.webp`、`wp_bug_beetle.webp`
物品類（白底）。**同一個對話生**，同樣大小。要看起來是「搗蛋的害蟲」，但仍然可愛、不噁心。
```
[物品共用風格] Only the UPPER HALF of a cute cheeky [fat lime-green caterpillar with tiny antennae / round shiny dark-purple beetle with little horns] peeking up out of a hole seen from the FRONT, mischievous grin, little arms raised, the bottom edge is cut straight as if the rest of the body is hidden inside a tree hole.
```
中文：從洞口探出**上半身**的搗蛋蟲（正面）：圓胖的萊姆綠毛毛蟲（有小觸角）／圓亮的深紫色甲蟲（有小角），調皮地笑、舉起小手；下緣切平，像身體其他部分藏在樹洞裡。

### 1-5 不能啄的：小鳥寶寶、松鼠 2 張 `wp_baby_bird.webp`、`wp_squirrel_peek.webp`
物品類（白底）。和蟲**同樣大小、同樣角度**，第 1 張附蟲的成品當參考。
```
[物品共用風格] Only the UPPER HALF of a [fluffy round baby bird chick, soft yellow down feathers, tiny orange beak open, chirping happily / cute chubby little red squirrel, big round eyes, both little paws resting on the edge, fluffy tail tip showing behind its head] peeking up out of a hole seen from the FRONT, sweet and innocent expression, the bottom edge is cut straight as if the rest of the body is hidden inside a tree hole.
```
中文：從洞口探出上半身（正面），表情天真可愛：
- `baby_bird`：毛茸茸的黃色小鳥寶寶，張開橘色小嘴在叫。
- `squirrel_peek`：小紅松鼠，雙手扶在洞口，頭後面露出一點尾巴尖。造型附 `images/wood/leaf_squirrel.webp` 當參考。

下緣都切平。**要一眼看得出和蟲不一樣**（顏色柔和、表情乖）。


### 1-6 王者挑戰啄錯的處罰 3 張（2026-12-19 家長追加）`wp_bird_sorry.webp`、`wp_baby_bird_scared.webp`、`wp_squirrel_scared.webp`
物品類（白底）。王者挑戰點到小鳥寶寶或小松鼠：啄木鳥要休息 2 秒（計時照走、蟲照冒，但點不到），這時候啄木鳥換成抱歉的樣子，被點到的小動物換成嚇到的樣子。
**請在原本那張圖的對話裡接著生**，並上傳原圖當參考，大小、角度、位置都要和原圖一樣（程式直接換圖，不另外對位置）。

**啄木鳥抱歉** `wp_bird_sorry.webp`：附 `wp_bird_idle.webp`。
```
[物品共用風格] same woodpecker, same size and angle as the attached image, still clinging to the invisible vertical tree trunk facing RIGHT, now looking sorry and embarrassed: head bowed down a little, eyes looking down with a guilty apologetic expression, one wing raised to scratch the back of its head, a small sweat drop next to its head, beak closed.
```
中文：同一隻啄木鳥、同樣大小和角度（還是抓在樹幹上、面向右），低頭、眼睛往下看、一臉不好意思，一隻翅膀抓頭，頭旁邊一滴汗。

**小鳥寶寶嚇到** `wp_baby_bird_scared.webp`：附 `wp_baby_bird.webp`。
```
[物品共用風格] same baby bird chick, same size, angle and position as the attached image, only the UPPER HALF peeking up out of a hole seen from the FRONT, now startled: eyes wide open, tiny wings flapping up in surprise, feathers puffed out, small beak open in a little gasp, a few tiny surprise lines around its head, the bottom edge is cut straight exactly like the attached image.
```
中文：同一隻小鳥寶寶、同樣大小位置，嚇了一跳：眼睛睜大、小翅膀舉起來、羽毛蓬起來、小嘴張開，頭旁邊幾條嚇到的小線。下緣和原圖一樣切平。

**小松鼠嚇到** `wp_squirrel_scared.webp`：附 `wp_squirrel_peek.webp`。
```
[物品共用風格] same little red squirrel, same size, angle and position as the attached image, only the UPPER HALF peeking up out of a hole seen from the FRONT, now startled: eyes wide open, both little paws up next to its cheeks in surprise, ears and fluffy tail tip standing straight up, mouth in a small round "oh!" shape, a few tiny surprise lines around its head, the bottom edge is cut straight exactly like the attached image.
```
中文：同一隻小紅松鼠、同樣大小位置，嚇了一跳：眼睛睜大、兩隻小手舉在臉頰旁、耳朵和尾巴尖豎起來、嘴巴張成小圓形。下緣和原圖一樣切平。

> 嚇到的樣子要「驚訝」不要「害怕哭哭」，孩子看了知道點錯了，但不會難過。


---

## 二、第 50 格：森林合唱團（7 張）

**玩法草案**：
- 樹樁小舞台上站著鳥、青蛙、蟋蟀三位歌手。小精靈指揮，三位依序唱一段，孩子照順序點回去，一次比一次長（像「我說你做」）。
- 每位歌手的**顏色、形狀、位置**都不一樣（不只靠顏色分辨）。輪到誰，誰就換成唱歌的圖、跳一下、發光（靜音也能玩）。聲音由程式合成。

> 重點：三位歌手的**體型要差不多大**（放在舞台上一樣醒目），全部正面朝前。待機和唱歌兩張要同一個角度、同樣大小，只換嘴巴和動作，切換時才不會跳動。

### 2-1 背景 `chorus_bg.webp`
直式 9:16。附 `images/wood/region02.webp` 當參考（藤蔓吊橋）。
```
[背景共用風格] A cozy little forest concert stage: a wide low tree stump stage in the lower middle of the picture, seen from the FRONT and slightly above, its flat top surface is EMPTY with plenty of space for three small performers standing side by side. Behind it, hanging vines with tiny flowers form an arch like curtains, soft glowing fireflies, a rope-and-plank vine bridge far in the background, warm late-afternoon light. The top surface of the stump and the area just above it are clear, with no objects.
```
中文：森林小舞台：畫面中下方一個寬寬矮矮的大樹樁當舞台（正面略俯視），**樹樁頂面是空的**，留位置給三位歌手並排站。後面有開小花的藤蔓垂下來像布幕、螢火蟲微光，遠處看得到藤蔓吊橋，暖暖的傍晚光線。樹樁頂面和上方不要有東西。

### 2-2 小鳥 2 張 `chorus_bird_idle.webp`、`chorus_bird_sing.webp`
物品類（白底）。**同一個對話生**。
```
[物品共用風格] A cute round little songbird standing and facing the viewer, bright ORANGE-RED feathers with a cream belly, a small pointed beak, a tiny feather tuft on its head, full body. [IDLE: beak closed, wings folded, calm happy smile / SINGING: beak wide open, head tilted up, wings spread out a little, eyes closed with joy, two small music notes floating near its beak]
```
中文：正面站著的圓圓小鳥，**橘紅色**羽毛、奶油色肚子、尖尖小嘴、頭上一撮毛。
- `idle`：嘴閉著、翅膀收起來。
- `sing`：張大嘴、抬頭、翅膀微微張開、開心閉眼，嘴邊飄兩個小音符。

### 2-3 青蛙 2 張 `chorus_frog_idle.webp`、`chorus_frog_sing.webp`
物品類（白底）。和小鳥**同樣大小**，第 1 張附小鳥成品當參考。
```
[物品共用風格] A cute chubby little frog sitting and facing the viewer, bright GREEN with a pale yellow belly, big round eyes on top of its head, wide friendly mouth, full body, about the same size as the attached bird. [IDLE: mouth closed in a smile, hands on its knees / SINGING: mouth wide open, a big round throat bubble puffed out under its chin, arms raised, eyes closed with joy, two small music notes floating near its mouth]
```
中文：正面坐著的圓胖青蛙，**綠色**、淺黃肚子、大眼睛在頭頂。
- `idle`：笑著閉嘴、手放膝蓋。
- `sing`：張大嘴、下巴鼓起一個大鳴囊、舉手、閉眼，飄兩個小音符。

### 2-4 蟋蟀 2 張 `chorus_cricket_idle.webp`、`chorus_cricket_sing.webp`
物品類（白底）。和小鳥**同樣大小**，附小鳥成品當參考。
```
[物品共用風格] A cute chubby little cricket standing upright on its back legs and facing the viewer, warm GOLDEN-BROWN body, long curly antennae, round shiny wings on its back, big friendly eyes, full body, about the same size as the attached bird. [IDLE: arms folded, calm smile / SINGING: wings raised and fanned out behind it, rubbing them together, mouth open in a happy song, antennae bouncing, two small music notes floating near it]
```
中文：用後腳站著、正面的圓胖蟋蟀，**金棕色**身體、長長捲捲的觸角、背上圓亮的翅膀。
- `idle`：手抱胸、微笑。
- `sing`：翅膀張開立起來互相摩擦、張嘴唱歌、觸角彈跳，飄兩個小音符。

> 三位歌手的顏色是**橘紅、綠、金棕**，形狀也差很多（鳥圓、青蛙寬扁、蟋蟀高瘦有觸角）。程式另外給每位一個固定位置（左、中、右）和不同的音高。

---

## 三、第 59 格：疊木頭蓋樹屋（8 張）

**玩法草案**（家長 12-14 定案：放上去就受重力）：
- 在大樹分岔的平台上疊木頭，材料有限（例如長木板 2、短木頭 3、圓木 2、三角屋頂 1）。
- 照角落的設計圖蓋（12-19 家長改：仿拼，比相似度；原本是屋頂過高度線），蓋好站穩 3 秒就過關，小松鼠住進去。
- 掉下去的木頭回到材料區，可以重來，不扣星、不限時。

> 重點：材料要用來算物理碰撞，所以**每種木頭都畫成正面、平平的形狀**（不要透視、不要斜放）。長方形就是長方形、圓木是正圓、屋頂是三角形，外形要乾淨，邊緣不要有突出的樹枝或釘子。四種木頭請**同一個對話生**，木頭顏色和質感一致。

### 3-1 背景 `th_bg.webp`
直式 9:16。附 `images/wood/region03.webp` 當參考（樹屋村）。
```
[背景共用風格] Under a giant friendly forest tree, seen from the FRONT: the thick trunk rises from the bottom of the picture and splits into a wide Y-shaped fork at about 60% from the top. Above the fork there is a large EMPTY open sky area with soft leaves only around the top corners and the edges, so a small tree house can be built in the empty space. Soft green grass and tiny flowers at the bottom, a few other tree houses far away in the background, gentle sunlight through the leaves.
```
中文：正面看的一棵森林大樹：粗樹幹從畫面下方長上來，在**畫面約 60% 高的地方分成 Y 字形的大分岔**。分岔上方是**一大片空的天空**，只有上方角落和邊緣有葉子，留位置蓋樹屋。下面是草和小花，遠處有其他樹屋，陽光從葉子間灑下來。
> 如果分岔上方被畫了東西，補一句：`IMPORTANT: the space above the fork must be completely empty sky, no house, no branches.`

### 3-2 地基平台 `th_base.webp`
物品類（白底）。程式會把它放在樹的分岔上，當成平平的地基。
```
[物品共用風格] A sturdy flat wooden deck platform seen exactly from the FRONT (side view, no perspective): a wide thick horizontal plank floor on top, with two short chunky wooden support beams angled underneath like a V, warm honey-brown wood with soft rounded edges. The top surface is perfectly flat and level. Wide horizontal composition inside the square.
```
中文：正面看（側視、沒有透視）的結實木頭平台：上面是寬寬厚厚的**水平木板地板**，下面有兩根短木樑斜撐成 V 字，暖蜂蜜色木頭。**頂面完全平、水平**。

### 3-3 長木板 `th_plank_long.webp`
物品類（白底）。
```
[物品共用風格] A single long flat wooden plank seen exactly from the FRONT (flat side view, no perspective, perfectly horizontal), a clean RECTANGLE about 5 times wider than it is tall, warm honey-brown wood grain, slightly rounded corners, two tiny nail dots at each end. No branches, nothing sticking out.
```
中文：一塊長木板，正面平視、完全水平，**乾淨的長方形**（寬約是高的 5 倍），暖蜂蜜色木紋、圓角，兩端各有兩個小釘點；不要有突出的東西。

### 3-4 短木頭 `th_block_short.webp`
物品類（白底）。
```
[物品共用風格] A single short chunky wooden block seen exactly from the FRONT (flat side view, no perspective), a clean RECTANGLE about 2 times wider than it is tall, same honey-brown wood as a plank, visible wood grain, slightly rounded corners. Nothing sticking out.
```
中文：一塊短短胖胖的木塊，正面平視，**乾淨的長方形**（寬約是高的 2 倍），和長木板同一種木頭、圓角。

### 3-5 圓木 `th_log.webp`
物品類（白底）。
```
[物品共用風格] A single round wooden log seen from the END (looking straight at the cut face), a perfect CIRCLE showing light tree rings in the middle and a thin brown bark ring around the edge, same warm wood color as the planks. Flat front view, no perspective.
```
中文：從切面看的一截圓木，**正圓形**，中間有淺色年輪、外圈一圈薄樹皮，和木板同色；正面平視。

### 3-6 三角屋頂 `th_roof.webp`
物品類（白底）。
```
[物品共用風格] A single small tree house roof seen exactly from the FRONT (flat view, no perspective): a clean TRIANGLE shape with a flat bottom edge, covered with overlapping rounded leaf-green wooden shingles, a tiny wooden ridge cap at the top point. The bottom edge is straight and level.
```
中文：正面平視的小樹屋屋頂：**乾淨的三角形**、底邊平直，上面鋪一片片圓圓的葉綠色木瓦，尖端有小木條。

### 3-7 蓋好的樹屋 `th_done.webp`
物品類（白底）。過關後的完成圖，給結尾卡片和劇情用。
```
[物品共用風格] A finished cute little tree house built from planks, small wooden blocks and round logs stacked together, with a leaf-green triangle roof on top, standing on a flat wooden deck platform, a little round window and a small door, a tiny flag on the roof, a cute chubby red squirrel waving happily from the doorway. Seen from the FRONT, same wood style as the attached planks.
```
中文：蓋好的可愛小樹屋：用長木板、短木塊、圓木疊成，上面是葉綠色三角屋頂，站在木頭平台上；有小圓窗、小門、屋頂一面小旗子，小紅松鼠從門口開心揮手。附長木板成品當參考，木頭風格一致。

### 3-8 地圖上的新樹屋 `th_map.webp`
物品類（白底）。過關後疊在木島地圖第 59 格旁邊的空草地上（地圖座標大約 [240, 2500]）。
```
[物品共用風格] A small cute wooden tree house with a leaf-green triangle roof sitting on a short tree stump, seen slightly from above like a map icon, same style as the attached tree house, tiny and simple, readable at small size.
```
中文：地圖用的小樹屋（略俯視、像地圖小圖示），和 3-7 同一個風格。家長 12-18 決定要做：過關後孩子回到地圖就看得到自己蓋的樹屋。

---

## 交圖狀態（2026-12-19）
- ✅ 23 張全部到齊、審過可用（家長 12-19 交件；鳥、青蛙、蟋蟀、蓋好的樹屋、地圖樹屋 8 張另交去掉地面陰影的版本）。
- 已放 `images/wood/games/`（不放 `SHELL`）：3 張背景原檔；20 張物品圖照規則去背（只去除與外框相連的白底＋被圍住的白色小縫，保留眼白），縮成 512。
  - 角色、樹洞、樹屋保留 512×512 方形（待機／動作兩張切換不會跳、探頭的動物對齊樹洞）；物理用的 5 種木頭（地基、長木板、短木頭、圓木、屋頂）裁切到內容。
- 下一步（家長 12-19 選）：照格子順序做試玩頁 20 → 50 → 59。
- ✅ 追加 3 張（12-19）：1-6 王者挑戰啄錯的處罰圖（啄木鳥抱歉、小鳥寶寶嚇到、小松鼠嚇到）已交、去背，版本 496 接上「休息 2 秒」。

## 四、交圖後我會做的事
1. 審圖：大小、角度一致；物品圖只去除與外框相連的白底（加上被圍住的白色小縫），先回報。
2. 檔案放 `images/wood/games/`，**不放 `SHELL`**。
3. 先做家長試玩頁，確認好玩、難度適合再接上地圖：
   - `#woodpecker-test`：啄木鳥抓蟲
   - `#chorus-test`：森林合唱團
   - `#treehouse-test`：疊木頭蓋樹屋（Matter.js 放進 `js/vendor/`）
4. 接上地圖：第 20、50、59 格**走到就停**，完成 ⭐3；之後照逐格重玩規則（島通關過才問，⭐3 或 🪙6）。
5. 疊木頭每關的材料、關數、高度線，在試玩頁給家長調（計劃第四節第 6 點）。
