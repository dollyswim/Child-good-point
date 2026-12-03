# 火山隧道快車：美術貼圖提示詞（方案 B，2026-12-03）

> 用途：貼在 3D 快車的道路、岩壁、岩漿、廣場上，讓程式畫的場景更像火島的黏土美術。到貨後我會轉成 512×512 的 webp（每張約 50KB，4 張合計約 200KB），填進 `js/tunnel.js` 的 `TEX_ART` 就會自動換上；沒到貨前照舊用程式畫的貼圖。
> 2026-12-03 加了第 5 張：村莊後方的天空背景。
> 交件放 `art_inbox/fire/tunnel/`，檔名用下表。**不放進 SHELL**（第一次玩快車才下載）。

## 共同規格（每張都要）
- **正方形 1024×1024**（我會縮成 512×512）。
- **無縫重複（seamless / tileable）**：左右、上下接起來看不出接縫——這是最重要的一條。
- **正上方往下看、平面、沒有透視、沒有陰影方向**（光線平均），不要有單一的大物件（重複時會很明顯）。
- 畫風：霧面黏土質感、柔和、有細細的手捏紋理，和火島其他圖一致（可附 `images/fire/map/scene01.webp` 當參考）。
- 沒有文字、沒有人物、沒有邊框。

## 1. 道路（`road`）
> 程式會再乘上各區域的顏色（車庫偏灰藍、洞穴紅褐、出口淺石板），所以這張要**偏淺、低彩度的米灰色**。

中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：壓實的火山泥土路面，夾雜大小不一的小碎石和細沙，有幾道淺淺的車輪壓痕方向一致（上下方向）。顏色偏淺、低彩度的米灰色，明暗變化柔和。霧面黏土質感、細細的手捏紋理，光線平均、沒有陰影方向。沒有大石頭、沒有文字。正方形 1024×1024，四邊可以無縫接起來。

English:
> A seamless tileable texture, top-down flat view: packed volcanic dirt road with small pebbles and fine sand, a few faint tire tracks running vertically. Light, low-saturation beige-grey colors with soft variation. Matte clay texture with subtle hand-sculpted detail, even lighting, no directional shadows. No large rocks, no text. Square 1024×1024, edges tile seamlessly.

## 2. 岩壁（`wall`）
> 隧道兩邊和天花板、路邊大石頭都用這張；程式會乘上區域顏色，所以也要**偏淺、低彩度的灰色**。

中文：
> 一張可無縫重複的貼圖，正面平視：凝固熔岩形成的玄武岩岩壁，有不規則的凹凸塊面、細小氣孔和幾道細裂縫。顏色偏淺、低彩度的灰色，明暗變化柔和。霧面黏土質感、細細的手捏紋理，光線平均、沒有陰影方向。沒有青苔、沒有文字。正方形 1024×1024，四邊可以無縫接起來。

English:
> A seamless tileable texture, flat front view: basalt rock wall formed from cooled lava, irregular faceted bumps, small pores and a few fine cracks. Light, low-saturation grey colors with soft variation. Matte clay texture with subtle hand-sculpted detail, even lighting, no directional shadows. No moss, no text. Square 1024×1024, edges tile seamlessly.

## 3. 岩漿（`lava`）
> 岩漿湖兩旁和路上的岩漿溝用這張，程式會讓它慢慢流動。這張**保留原本的鮮豔顏色**。

中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：可愛的卡通岩漿表面，亮橘色和黃色的發亮岩漿，上面漂著幾塊深紅褐色的冷卻硬殼，有柔和的流動紋路。霧面黏土質感、明亮溫暖、不可怕。光線平均。沒有文字。正方形 1024×1024，四邊可以無縫接起來。

English:
> A seamless tileable texture, top-down flat view: cute cartoon lava surface, glowing bright orange and yellow lava with a few dark red-brown cooled crust pieces floating on it, soft flowing patterns. Matte clay texture, bright and warm, not scary. Even lighting. No text. Square 1024×1024, edges tile seamlessly.

## 4. 廣場石板（`plaza`）
> 道路盡頭團結火堆廣場的地面（比照港口村地圖上淺色的石板路）。程式會乘上淡淡的米色，所以要**偏淺**。

中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：淺米色的圓潤石板地，石板大小不一、邊緣圓圓的，石縫之間是細細的深色縫線，像港口村地圖上的石板路。顏色偏淺、柔和。霧面黏土質感、細細的手捏紋理，光線平均、沒有陰影方向。沒有文字。正方形 1024×1024，四邊可以無縫接起來。

English:
> A seamless tileable texture, top-down flat view: light beige rounded flagstone paving, stones of varied sizes with rounded edges and thin darker gaps between them, like the stone path in the reference village map. Light, soft colors. Matte clay texture with subtle hand-sculpted detail, even lighting, no directional shadows. No text. Square 1024×1024, edges tile seamlessly.

## 5. 村莊後方的天空背景（`sky`，2026-12-03 家長加）
> 和前 4 張不同：**不是**無縫貼圖，是一張橫幅背景，掛在村莊後面的一段大圓弧上。到貨後我轉成 2048×512 的 webp（約 120KB）。圖到之前，遊戲裡用程式畫的白雲。
規格：**橫式 4:1（建議 4096×1024 或 2048×512）**；**下面 1/4 要是透明，或純白讓我去背**（才能和 3D 的海、地面接起來）；左右兩端顏色要接近（圓弧兩端看得到）。

中文：
> 霧面黏土質感的兒童遊戲天空背景，寬幅全景。明亮溫暖的白天藍天，上方偏深藍、靠近地平線變成淡藍和一點點暖橘色，飄著幾朵圓圓胖胖的卡通白雲。畫面中間偏左的遠方地平線上，一座可愛的火山冒著一縷白灰色的煙（和火島地圖的火山一樣）；地平線兩側是淡藍色的海平線和遠遠的小島輪廓。整張很柔和、不搶眼，因為前面還有村莊和房子。下面四分之一留空（純白），沒有地面、沒有房子、沒有人物、沒有文字。橫式 4:1。
English:
> Matte clay-textured children's game sky backdrop, wide panorama. A bright warm daytime blue sky, deeper blue at the top fading to pale blue with a hint of warm orange near the horizon, a few round puffy cartoon clouds. Slightly left of center on the distant horizon, a cute volcano with a thin grey-white smoke plume (same style as the volcano on the fire island map); pale blue sea horizon and tiny distant island silhouettes on both sides. Soft and unobtrusive, since the village sits in front. Leave the bottom quarter empty (plain white): no ground, no houses, no characters, no text. Landscape 4:1.

## 6～8. 第二批貼圖（2026-12-03 家長：路面和兩側灰色也要美術紋理）
> 規格同第 1～4 張（正方形 1024×1024、**無縫重複**、正上方往下看、光線平均、偏淺低彩度，程式會乘上區域顏色）。目前遊戲裡先用程式畫的版本。

### 6. 車庫鋼板地面（`metal`）
中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：基地車庫的金屬地板，一塊塊方形鋼板拼接，表面有防滑菱形紋，接縫處有圓圓的鉚釘，帶一點點使用過的刮痕。顏色偏淺、低彩度的灰色。霧面黏土質感、細細的手捏紋理，光線平均、沒有陰影方向。沒有文字。正方形 1024×1024，四邊可以無縫接起來。
English:
> A seamless tileable texture, top-down flat view: metal floor of a base garage, square steel plates joined together, anti-slip diamond tread pattern, round rivets along the seams, a few light scratches. Light, low-saturation grey. Matte clay texture with subtle hand-sculpted detail, even lighting, no directional shadows. No text. Square 1024×1024, edges tile seamlessly.

### 7. 路肩碎石（`gravel`）
中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：火山碎石地，大大小小圓潤的小石頭和碎石子鋪滿地面，石頭之間有細砂。顏色偏淺、低彩度的灰色，深淺有變化。霧面黏土質感、細細的手捏紋理，光線平均、沒有陰影方向。沒有大石頭、沒有文字。正方形 1024×1024，四邊可以無縫接起來。
English:
> A seamless tileable texture, top-down flat view: volcanic gravel ground, rounded small stones and pebbles of various sizes covering the ground, fine sand between them. Light, low-saturation grey with tonal variation. Matte clay texture with subtle hand-sculpted detail, even lighting, no directional shadows. No large rocks, no text. Square 1024×1024, edges tile seamlessly.

### 8. 洞穴路面加強版（`road2`，取代第 1 張）
> 第 1 張道路太平滑，遊戲裡看不太出紋理。這張要**凹凸和碎石更明顯**。
中文：
> 一張可無縫重複的貼圖，正上方往下看的平面：壓實的火山泥土路，有明顯的小碎石、幾道細細的乾裂紋和淺淺的坑洞，碎石有清楚的立體感（凸起、陰影柔和）。顏色偏淺、低彩度的米灰色，明暗對比比一般泥土再明顯一點。霧面黏土質感、細細的手捏紋理，光線平均。沒有大石頭、沒有輪胎痕、沒有文字。正方形 1024×1024，四邊可以無縫接起來。
English:
> A seamless tileable texture, top-down flat view: packed volcanic dirt road with clearly visible small pebbles, a few thin dry cracks and shallow dimples; the pebbles have clear volume (raised, soft shading). Light, low-saturation beige-grey, with slightly stronger contrast than plain dirt. Matte clay texture with subtle hand-sculpted detail, even lighting. No large rocks, no tire tracks, no text. Square 1024×1024, edges tile seamlessly.

## 檢查方式（到貨時我會做）
- 把每張 2×2 排在一起看有沒有接縫；有接縫我用程式修邊或請 Gemini 重畫。
- 進遊戲截圖給你比較「程式畫 vs 美術貼圖」再決定要不要換。
