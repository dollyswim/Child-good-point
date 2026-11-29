# 火島第 30 格「放大鏡找出奇怪的黑塊」新背景：Gemini 提示詞（2026-11-29）

用途：放大鏡找東西的田地背景。App 會把 10 樣小東西（黑塊 3 塊、圓石頭、土塊、火山石、斷掉的葡萄藤）隨機撒在上面，孩子拖著放大鏡找。
背景要**整張都熱鬧、到處都有小東西可以藏**，但**不能出現像黑塊的東西**（黑色、平平直直、有稜角的硬塊）。

## 規格
- 橫式 **4:3，1600×1200**（或更大，比例一樣）。
- 由上往下、稍微斜一點的俯視角（和火島地圖同一種視角），**整張都是田地地面**，沒有天空、沒有地平線。
- 畫風：霧面黏土質感的 3D，和火島地圖、田間物件圖一致；柔和溫暖的光，**不要暗角、不要邊框、不要文字**。
- 地面是中等亮度的紅棕色泥土（不要太暗，黑色小東西放上去要看得到，但要仔細找）。

## 中文提示詞（貼給 Gemini）
> 霧面黏土質感的 3D 兒童遊戲場景，由上往下稍微斜的俯視角，整個畫面都是一片被弄亂的火山島農田地面，沒有天空、沒有地平線。中等亮度的紅棕色泥土地，上面到處散落很多很小的東西：大小不一的灰色和米色小卵石、一捏就碎的土塊、乾掉的葡萄葉、零碎的小樹枝和斷掉的藤蔓、幾顆掉落的紫色葡萄、一叢一叢的小草和小嫩芽、淺淺的小坑和地面裂縫、腳印和輪子壓過的淺痕。東西要**平均分佈在整張畫面**，每一區都一樣熱鬧，適合玩「找找看」遊戲。所有東西都是圓圓的、軟軟的自然形狀。**不要有黑色的、邊緣平直的、有稜角或金屬感的東西**，不要工具、不要人物、不要動物、不要房子、不要大石頭、不要岩漿。柔和溫暖的光線，沒有暗角、沒有邊框、沒有文字。橫式 4:3，1600×1200。

## English prompt
> Matte clay-textured 3D children's game scene, top-down slightly angled view, the whole frame is the messy ground of a volcano-island farm field, no sky, no horizon. Medium-bright reddish-brown soil scattered everywhere with many small things: grey and beige pebbles of different sizes, crumbly dirt clods, dry grape leaves, small twigs and broken vine pieces, a few fallen purple grapes, little tufts of grass and tiny sprouts, shallow small pits and cracks in the ground, faint footprints and wheel ruts. Spread the clutter **evenly across the entire image** so every area is equally busy, like a hidden-object game. All objects have soft, rounded, natural shapes. **No black, straight-edged, angular or metallic objects**, no tools, no people, no animals, no houses, no large rocks, no lava. Soft warm lighting, no vignette, no border, no text. Landscape 4:3, 1600×1200.

## 交件後
照慣例先收齊檢查規格（比例、亮度、有沒有像黑塊的東西），給家長看過再換上：
- 檔名 `images/fire/task/field_find.webp`（不放 SHELL，第 40 格以前背景下載）。
- `js/fire.js` 的 `FIELD_BG` 換成整張圖、`FIELD_AREA` 放寬到整張（留邊 6%）。
