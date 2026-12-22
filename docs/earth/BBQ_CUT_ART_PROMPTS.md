# 烤肉「切材料」改版：美術提示詞（雞肉拆封、肉刀／菜刀、生肉／蔬菜砧板分開）

> 家長 2026-12-21 要求｜改 `js/cook.js` 烤肉第 ① 步「切材料」｜交件放 `art_inbox/earth/cook/`，我審查後存 `images/earth/cook/`（不放 SHELL）。**圖到了再一起改程式**（家長選）。

## 家長 12-21 定案的玩法
1. **雞肉拆封**：超市的盒裝雞肉（`market/item_chicken`，保鮮膜包著）**點一下就打開**，換成拆封的盒子，雞肉自動移到**生肉砧板**上，並且**去骨**（盒裡是帶骨雞腿，砧板上換成去骨的 `chicken_raw`，說明要講「移到砧板上並去骨」；家長 12-22）。
2. **刀和砧板都分開**：紅色＝生肉（肉刀＋生肉砧板）、綠色＝蔬菜（菜刀＋蔬菜砧板）。放錯砧板、拿錯刀都只給提示（「生肉要用紅色的肉刀喔！」），不會失敗。
3. **切法比照蔬菜湯**（`js/kitchen.js`）：拿刀，沿食材上的白色虛線往下滑；虛線由程式畫。雞肉 3 刀、蘑菇 2 刀、花椰菜 2 刀，切完換成切好的圖（沿用 `chicken_cubes`、`mushroom_slices`、`broccoli_florets`）。
4. 蘑菇、花椰菜放蔬菜砧板，沿用超市的 `item_mushroom`、`item_broccoli`，不用新圖。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。我只去除與外框相連的白底再接進遊戲。
2. **6 張在同一個對話連續生**。第 2 張起附第 1 張成品，加 `same style and scale as the attached image`。
3. 參考圖：
   - 刀附 `kitchen/knife.webp`（同一把刀的形狀、大小，只換把手顏色）。
   - 砧板附 `kitchen/cutting_board.webp`（同形狀、同角度）。
   - 雞肉附 `market/item_chicken.webp`（同一個淺藍色盒子）和 `cook/chicken_cubes.webp`（同樣的肉色）。
4. 標「同一個」的要附前一張，加 `same object, same angle, same size as the attached image`，程式換圖才不會跳。

## 共用風格（每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1, no shadow
```

## 6 張
| 檔名 | 主體（英文） | 中文（用在哪） |
|---|---|---|
| `knife_meat` | `one cute kitchen knife, same shape and size as the attached knife, but with a chunky bright RED plastic handle with two round rivets, shiny silver blade, lying flat diagonally` | 肉刀（紅把手；附 `kitchen/knife`） |
| `knife_veg` | `same knife as the attached image (same shape, angle and size), but the handle is chunky bright GREEN plastic` | 菜刀（綠把手；附上一張 `knife_meat`） |
| `board_meat` | `one rounded rectangular plastic cutting board with a short handle with a hole, soft light RED / coral color, a small simple chicken-drumstick shape engraved in one corner, same shape and angle as the attached cutting board, top surface empty and clearly visible` | 生肉砧板（附 `kitchen/cutting_board`） |
| `board_veg` | `same cutting board as the attached image (same shape, angle and size), but soft light GREEN color with a small simple leaf shape engraved in the corner` | 蔬菜砧板（附上一張 `board_meat`） |
| `chicken_tray_open` | `the same light-blue food tray as the attached image, but the clear plastic wrap is peeled back and curled at one side, inside are two pieces of raw boneless chicken thigh meat, pale pink, smooth, no bones` | 拆封的雞肉盒（點盒子之後；附 `market/item_chicken`） |
| `chicken_raw` | `one piece of raw boneless chicken thigh meat, pale pink with a little soft white edge, flat and slightly rounded oval shape lying flat, same pink color as the attached chicken cubes, nothing else` | 放在生肉砧板上要切的雞肉（附 `cook/chicken_cubes`；程式在上面畫 3 條虛線） |

## 審查重點（我收圖時會看）
- 兩把刀、兩塊砧板形狀和大小一樣，只差顏色，換圖不跳。
- `chicken_raw` 夠扁、夠寬，3 條虛線畫得上去；顏色跟 `chicken_cubes` 一樣。
- `chicken_tray_open` 和 `item_chicken` 是同一個盒子、同一個角度。
- 白底：只去除與外框相連的白底；保鮮膜的白色反光、刀面反光不能被挖掉。

## 備註
- 超市圖 `item_chicken` 是帶骨的雞腿，拆封後改成去骨雞腿肉（串燒用去骨的才切得成丁）。如果想要前後一致，可以再生一張 `item_chicken2`（同一個盒子，保鮮膜包著兩塊去骨雞腿肉），超市、冰箱、採購一起換。

## 審查紀錄
- **12-22 第 1 批（4 張）**：`knife_meat`、`board_meat`、`chicken_raw` 通過，已存 `images/earth/cook/`（1024 原圖去背，寬 512）。
  - 肉刀和 `kitchen/knife` 同形狀，紅把手兩顆金色鉚釘；生肉砧板和 `kitchen/cutting_board` 同形狀同角度，角落有雞腿圖案。
  - 生雞肉夠寬（512×377），3 條虛線畫得上去；顏色比 `chicken_cubes` 稍淡一點，可以接受。
  - `knife_veg`、`board_veg` 生的時候要附這次的 `knife_meat`、`board_meat`。
  - `chicken_tray_open`：同一個淺藍盒子、同角度、保鮮膜掀開，但裡面是**帶骨雞腿**（提示詞寫去骨雞腿肉），跟超市圖一致、跟 `chicken_raw` 不一致。**家長 12-22：照用**，已存 `images/earth/cook/`；做程式時，雞肉移到生肉砧板上換成去骨的 `chicken_raw`，並用說明告訴孩子（例如小莉：「把雞腿移到砧板上，骨頭先去掉，只留雞肉！」）。
- **12-22 第 2 批**：`knife_veg`、`board_veg` 通過，**6 張到齊**。和肉刀、生肉砧板輪廓重疊 99.6%（同一個裁切框），換圖不跳。菜刀綠把手兩顆金色鉚釘；蔬菜砧板淺綠、角落葉子圖案。
- **12-22 程式已改好（版本 2026.12.22-522）**：見 `docs/HANDOFF.md`。
