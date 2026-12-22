# 我的餐廳 3b：做菜小遊戲美術提示詞（烤肉、蛋糕、章魚燒）

> 家長 2026-12-21 要求｜我的餐廳經營模式第 3b 批（`docs/earth/MY_RESTAURANT_PLAN.md`）｜交件放 `art_inbox/earth/cook/`，我審查後存 `images/earth/cook/`（不放 SHELL）。
> 蔬菜湯用 `js/kitchen.js`、珍珠奶茶用 `js/tea.js`，不用新圖；下面是 3 道新菜。

## 玩法前提（家長 12-21）
- **開店前一次做好**：開店前先選每道菜要做幾份，每道菜玩一次做菜遊戲、一次做出那麼多份；營業時只要送餐、收錢。做太多賣不完就浪費（3c 再做跟萊莫換材料）。
- 所以畫面上會同時出現好幾份（例如 3 串烤串、6 顆章魚燒），由程式把同一張圖排好幾個。

## 使用方式
1. 一張只畫一個東西，白底，不要文字。我只去除與外框相連的白底再接進遊戲。
2. **同一組在同一個對話連續生**（共用＋蛋糕一組、烤肉一組、章魚燒一組）。第 2 張起附第 1 張成品，加 `same style and scale as the attached image`。
3. 標「同一個」的（同一個碗、同一個烤模、同一根竹籤）要先生第一張，再附它生後面的，加 `same object, same angle, same size, same position as the attached image`，程式換圖才不會跳。
4. 參考圖：烤肉附 `resto/dish_stone_bbq.webp`、蛋糕附 `resto/dish_hazelnut_cake.webp`、章魚燒附 `resto/dish_takoyaki.webp`（成品的顏色、盤子要一致）。

## 共用風格（每張貼在最前面）
```
Cute 3D game asset, soft clay-toy style, rounded chunky shapes, gentle glossy highlights, soft studio lighting, warm natural colors, children's mobile game, clean silhouette readable at small size, slight 3/4 top-down view, centered, single object, no text, no letters, no numbers, no logos, plain white background, square 1:1, no shadow
```

## 沿用的圖（不用畫）
- 背景：料理教室的 `kitchen/zoom_prep`（備料檯）、`zoom_stove`（爐子＋烤箱）、`zoom_sink`（水槽）。
- 器具：`kitchen/knife`、`cutting_board`、`cutting_board_dirty`、`sponge`；`trip/tongs`（夾子）、`trip/slab_flat`（火山岩板，燒熱的紅光由程式畫）。
- 材料：超市 `market/item_chicken`、`item_broccoli`、`item_mushroom`、`item_egg`、`item_flour`、`item_milk`；`trip/hazelnuts`（榛果）、`trip/milk_bottle2`。
- 成品：`resto/dish_stone_bbq`、`dish_hazelnut_cake`、`dish_takoyaki`。

---

## 一、共用（3 張）
| 檔名 | 主體（英文） | 中文（用在哪） |
|---|---|---|
| `mixing_bowl` | `one large empty round cream-colored ceramic mixing bowl, viewed from 45 degrees above so the EMPTY inside is clearly visible` | 攪拌碗（蛋糕、章魚燒調麵糊） |
| `whisk` | `one cute wire balloon whisk with a chunky orange wooden handle, lying flat` | 打蛋器 |
| `spice_jar` | `one small round glass spice jar filled with red-orange chili spice flakes, a chunky dark volcanic-rock style lid with a tiny glowing orange crack pattern` | 火山香料罐（烤肉撒香料；採購、冰箱也用這張） |

## 二、🔥 火燒石板烤肉（6 張）
**玩法**（要做幾份就串幾串）：洗花椰菜、蘑菇 → 切雞肉丁、花椰菜小朵、蘑菇片 → 照順序串竹籤（雞肉、蘑菇、花椰菜） → 撒火山香料 → 用夾子放上燒熱的岩板 → 變色了用夾子翻面（太久會冒煙提醒，不會失敗） → 夾到盤子上，完成。

| 檔名 | 主體（英文） | 中文 |
|---|---|---|
| `chicken_cubes` | `a small neat pile of raw chicken breast cubes, soft pale pink, clean and cute, not gross` | 切好的生雞肉丁 |
| `broccoli_florets` | `three small fresh green broccoli florets` | 花椰菜小朵 |
| `mushroom_slices` | `four cute sliced brown mushroom pieces, showing the mushroom shape cross-section` | 蘑菇片 |
| `skewer_empty` | `one long plain wooden bamboo skewer lying diagonally, pointed tip on the right` | 空竹籤（第 1 張；後面 2 張附它） |
| `skewer_raw` | `the SAME wooden skewer, same angle, now threaded with raw food in order: pale pink chicken cube, brown mushroom slice, green broccoli floret, chicken cube, mushroom slice, chicken cube` | 串好的生烤串 |
| `skewer_cooked` | `the SAME skewer, same angle, same food in the same order, now grilled: golden-brown chicken with dark grill marks, roasted mushroom and broccoli, sprinkled with red-orange spice flakes` | 烤好的烤串（翻面中由程式從生的漸變過去） |

## 三、🌰 森林榛果蛋糕（9 張）
**玩法**（一個蛋糕切 4 片；要賣的份數決定烤幾個）：打 2 顆蛋進碗 → 倒牛奶 → 加麵粉 → 用打蛋器畫圈攪拌（結塊變滑順） → 倒進烤模 → 放進烤箱、轉旋鈕等它烤好（用時鐘提示，不能太早拿） → 戴隔熱手套拿出來、放涼、倒到盤子上 → 擠鮮奶油、放榛果裝飾，完成。

| 檔名 | 主體（英文） | 中文 |
|---|---|---|
| `bowl_eggs` | `the SAME cream mixing bowl, same angle, with two cracked raw eggs inside (two bright yellow yolks in clear egg white)` | 碗裡 2 顆蛋（附 `mixing_bowl`） |
| `bowl_batter` | `the SAME cream mixing bowl, same angle, filled with smooth pale yellow cake batter, a soft swirl on the surface` | 攪拌好的麵糊（結塊的樣子由程式疊白點） |
| `egg_shells` | `two cracked empty white eggshell halves` | 打完的蛋殼 |
| `cake_pan` | `one empty round metal cake pan, viewed from 45 degrees above so the EMPTY inside is visible` | 空烤模（第 1 張；後面 2 張附它） |
| `cake_pan_batter` | `the SAME round cake pan, same angle, filled halfway with smooth pale yellow batter` | 倒好麵糊的烤模 |
| `cake_pan_baked` | `the SAME round cake pan, same angle, with a golden-brown fluffy baked sponge cake risen slightly above the rim` | 烤好的蛋糕（還在烤模裡） |
| `oven_mitt` | `one cute thick quilted oven mitt, orange with a cream cuff` | 隔熱手套 |
| `cake_plain` | `one plain round golden sponge cake on a round cream plate, no decoration, no cream, same plate as the attached cake image` | 倒出來、還沒裝飾的蛋糕（附 `dish_hazelnut_cake`） |
| `piping_bag` | `one cute white cream piping bag with a star-shaped tip, filled with whipped cream` | 擠花袋（鮮奶油一球一球由程式畫） |

## 四、🐙 深海章魚燒（9 張）
**玩法**（一份 6 顆、烤盤一次 9 洞，依份數烤一盤或兩盤）：切章魚腳成小塊 → 碗裡打蛋、加麵粉和水攪拌成麵糊 → 章魚燒烤盤刷油 → 每個洞倒麵糊 → 每個洞放 1 塊章魚 → 底部變金黃就用竹籤翻半圈，再翻一次變圓球 → 夾進船盤，淋醬、擠美乃滋、撒海苔（由程式畫），完成。

> 章魚用「料理用的章魚腳」，**不要有臉**，避免孩子覺得在切可愛的章魚角色。

| 檔名 | 主體（英文） | 中文 |
|---|---|---|
| `octo_tentacle` | `one cooked octopus tentacle as a food ingredient, soft reddish-pink with little round suction cups, curled tip, NO face, no eyes` | 章魚腳（要切的） |
| `octo_bits` | `a small neat pile of bite-size cooked octopus pieces, reddish-pink with tiny suction cups, no face` | 切好的章魚塊 |
| `tk_pan` | `one black cast-iron takoyaki pan with NINE round half-sphere holes in a 3 by 3 grid, all holes EMPTY, a short wooden handle on the right, STRAIGHT TOP-DOWN VIEW, flat and centered` | 章魚燒烤盤（**正上方俯視**，程式把球疊在洞上） |
| `batter_jug` | `one small cream ceramic pouring jug with a spout, filled with pale yellow batter` | 麵糊壺 |
| `tk_raw` | `one round hole-sized circle of runny pale yellow batter with a small reddish octopus piece in the middle, STRAIGHT TOP-DOWN VIEW` | 剛倒的麵糊（疊在洞上） |
| `tk_half` | `one half-cooked takoyaki seen STRAIGHT FROM ABOVE: a golden-brown crispy half turned up, with a little runny pale batter still around the edge` | 翻了一半 |
| `tk_done` | `one perfectly round golden-brown takoyaki ball seen STRAIGHT FROM ABOVE, crispy and glossy` | 烤好的圓球 |
| `tk_picks` | `two thin bamboo takoyaki picks lying side by side` | 翻面竹籤 |
| `tk_boat` | `one empty light wooden takoyaki boat tray, viewed from 45 degrees above, same boat as the attached image` | 空船盤（附 `dish_takoyaki`） |

> `tk_raw`、`tk_half`、`tk_done` 要一樣大（都剛好塞滿一個洞）：先生 `tk_done`，再附它生另外兩張，加 `same size and same top-down view as the attached image`。

---

## 五、🐙 章魚燒追加：刷油（家長 12-22，2 張）
原本規劃的「章魚燒烤盤刷油」因為沒有刷子的圖先省略，改成只有「轉旋鈕燒熱烤盤」。家長 12-22：加回來。
**玩法**（圖到了再改程式）：燒熱烤盤 → **點油碗把刷子沾油 → 拿刷子在 9 個洞上刷一刷**（刷過的洞由程式畫一層油亮反光）→ 倒麵糊。章魚燒變 8 步。
參考圖：附 `cook/tk_pan.webp`（同一個烤盤的比例）和 `cook/whisk.webp`（同樣的把手風格）。2 張在同一個對話生，第 2 張附第 1 張，加 `same style and scale as the attached image`。

| 檔名 | 主體（英文） | 中文（用在哪） |
|---|---|---|
| `oil_brush` | `one cute small silicone basting brush with soft golden-yellow silicone bristles that look a little glossy with oil, a chunky orange wooden handle like the attached whisk, lying flat diagonally, bristles at the top left` | 刷油的刷子（一定要） |
| `oil_cup` | `one small round shallow ceramic dipping bowl, cream colored like a mixing bowl, half filled with clear golden cooking oil with a soft shiny highlight, viewed from 45 degrees above so the oil inside is clearly visible` | 小油碗（刷子先在這裡沾油；只給刷子的話，就改成小莉先沾好油） |

**審查重點**：刷毛的金黃色和烤盤的黑色要分得清楚；刷子大小大約是烤盤一個洞的 2～3 倍長；油碗裡的油要看得出是液體（有反光），白色反光不能被去背挖掉。

## 數量與順序建議
| 組 | 張數 | 順序 |
|---|---|---|
| 共用＋蛋糕 | 3＋9＝12 | `mixing_bowl` → `bowl_eggs` → `bowl_batter` → `whisk` → `egg_shells` → `cake_pan` → `cake_pan_batter` → `cake_pan_baked` → `oven_mitt` → `cake_plain` → `piping_bag` → `spice_jar` |
| 烤肉 | 6 | `skewer_empty` → `skewer_raw` → `skewer_cooked` → `chicken_cubes` → `broccoli_florets` → `mushroom_slices` |
| 章魚燒 | 9 | `tk_pan` → `tk_done` → `tk_half` → `tk_raw` → `octo_tentacle` → `octo_bits` → `batter_jug` → `tk_picks` → `tk_boat` |

合計 **27 張**。家長 12-21：圖到之前，3b 先做營業流程（沿用餐廳打工的帶位、點餐、送餐、結帳找錢、收拾）＋蔬菜湯＋珍珠奶茶；三道新菜等圖到再一道一道接上。

> 2026-12-21：27 張已接進 `js/cook.js`（版本 516）。

## 審查紀錄
- **12-21 第 1 批（共用 3 張）**：`spice_jar`、`whisk`、`mixing_bowl` 通過。原圖 `art_inbox/earth/cook/`，去背後放 `images/earth/cook/`（寬 512，不放 SHELL）。
  - 都是純白底、主體完整。只去掉與外框相連的白底（min≥246、sat≤8）；打蛋器鐵絲中間圍住的純白（≥400 像素）也一起去掉，否則鐵絲之間會留白塊。
  - 攪拌碗有一圈碗腳，之後 `bowl_eggs`、`bowl_batter` 一定要附這張，碗型才會一樣。
  - 火山香料罐之後也可以取代採購、冰箱的 🌶️ 表情符號。
- **12-21 第 2 批（烤肉 5 張）**：`skewer_empty`、`skewer_raw`、`skewer_cooked`、`chicken_cubes`、`broccoli_florets` 通過。
  - 3 根竹籤位置幾乎完全重疊（輪廓重疊 99.5% 以上），去背時 3 張用**同一個裁切框**（原圖 250,470–1735,1560 → 512×376），程式換圖、漸變不會跳。
  - 串的順序照提示詞：雞肉、蘑菇、花椰菜、雞肉、蘑菇、雞肉；烤好的有烤痕和紅色香料。
- **12-21 第 3 批（壓縮檔 `resto_cook_assets_1_to_3.zip`）**：烤肉 `mushroom_slices`＋蛋糕 9 張全部通過（壓縮檔裡前 8 張是第 1、2 批的 1024 版，沿用 2000 原圖）。
  - 碗 3 張（`mixing_bowl`、`bowl_eggs`、`bowl_batter`）輪廓完全重疊；烤模 3 張（`cake_pan`、`_batter`、`_baked`）重疊 99.6%。各用**同一個裁切框**（1024 原圖：碗 93,156–931,888 → 512×447；烤模 92,176–932,860 → 512×417）。`mixing_bowl` 因此改用 1024 版重裁（檔名不變，還沒有程式用到）。
  - `cake_plain` 的盤子和 `dish_hazelnut_cake` 一樣；成品是夾層蛋糕，裝飾完換成品圖即可。
  - 蘑菇片之間圍住的白底（9634 像素）、隔熱手套掛環的洞也一起去掉。
- **12-21 第 4 批（`resto_cook_assets_4_takoyaki.zip`）**：章魚燒 9 張全部通過，**27 張到齊**。
  - 烤盤正上方俯視、9 個洞、木柄在右；章魚腳、章魚塊沒有臉。
  - `tk_raw`／`tk_half`／`tk_done` 輪廓重疊 99.5% 以上，用同一個裁切框（1024 原圖 202,203–822,823 → 256×256）。
  - `batter_jug` 把手的洞一起去掉；`octo_bits` 底下有一圈淡灰影子，改用「與外框相連、min≥170、sat≤20」才去乾淨（白色切面在章魚塊裡面，沒被吃到）。12-21 家長重給純白底、沒有影子的 `octo_bits`（2000 原圖），照一般條件（min≥246、sat≤8、與外框相連）去背，已換上。
  - `tk_boat` 和 `dish_takoyaki` 的船盤同色同形。
- **12-22 第 5 批（刷油 2 張）**：`oil_brush`、`oil_cup` 通過（2000 原圖去背，寬 512）。刷子黃色矽膠刷毛、有油亮反光、木頭把手；油碗奶油色、金黃色油有反光，去背沒有挖到油面。
- **12-22 刷油程式已改好（版本 2026.12.22-522）**：章魚燒變 8 步。
