# 土島｜火星前進基地 V0.1 精簡版（家長 2026-12-06 提供；取代先前分鏡 2-3 的提案與七階段完整規格）

## 家長規格重點
- 定位：玩家與伊格尼降落紅土荒漠，誤以為抵達火星，用火箭攜帶的設備建立前進基地。
- 美術：Isometric 2.5D 黏土風格；場景＝紅砂岩荒漠、火箭、基地建設空地。
- 操作：點選、拖曳、簡易連線；約 1～2 分鐘；不設生命值、倒數。
- 開場：伊格尼「成功啦！我們終於抵達火星了！」「在正式探索之前，我們得先建立一座前進基地！」→ 打開火箭物資艙。
- 6 項設備：生活艙（休息）、太陽能板（發電）、儲能電池（儲電）、通訊天線（聯絡火島）、儲水槽（存水）、食物儲藏箱（存食物）；電纜是附屬素材，不另管數量。
- 階段一：從物資艙把 6 項設備拖到指定位置；放對自動吸附（生活艙展開、太陽能板展開），放錯回原位；不另做卸貨、組裝。
- 階段二：3 組簡化連線：太陽能板→儲能電池、儲能電池→生活艙、儲能電池→通訊設備；完成後電力流動動畫、生活艙亮燈；伊格尼「太陽能板可以發電，電池則可以將電能儲存起來！」
- 階段三：伊格尼「可是到了晚上，沒有太陽光的時候怎麼辦呢？」→ 日夜切換按鈕。白天：太陽能板發電、電池充電、生活艙與通訊正常；夜晚：太陽能板停、電池放電、生活艙仍亮。伊格尼「原來白天儲存的電能，晚上也可以使用！」完成切換即基地完成。不算功率、容量、耗電。
- 結尾（2026-12-10 家長：改回分鏡草稿第 3～9 句）：「完成了！這是火星上的第一座基地！」→「來試試天線：喂喂，火島，聽得到嗎？」→ 旁白（沙沙……「伊格尼？……你們……在哪……」）→「是洛洛的聲音！……啊，斷掉了。」→「奇怪，從火星打回火島，怎麼這麼快就接通了？」→「……一定是我的天線太厲害了！哈哈！」→ 我（這裡真的是火星嗎？）→ 尼尼從岩石後探頭 →「天啊！！！」「你看到了嗎？！那裡有生物！」「我們竟然發現了火星生物！」→ 接第二章。
- 通關後：基地設施永久留在土島地圖上；不重複觸發；不需管理電力、食物、水。
- 限制：不做自由建造、物理引擎、電力數值模擬、故障維修、額外檢查關卡、太空生存、能源管理介面；不影響其他島。
- 驗收：6 項可拖放、3 組連線、電流方向正確、日夜狀態正確、正確接尼尼登場、Android 流暢、完成狀態可保存。

## 家長 12-06 決定
- 首次完成獎勵：⭐3。
- 基地後**直接演完第二章**「原來這裡是土島」（第 0 格一次演完；原本第 12 格的內容搬到第 0 格）。第 12 格改成一般格＋沿路短句（家長 12-06）。
- 先做試玩 `#base-test`（不寫存檔、暫代圖），同時給美術提示詞，圖到了再換。

## 實作（2026-12-06，`js/earth-base.js`）
- `CGPEarthBase(A).play(child, {noChapter2})`；試玩選單 `testMenu()`：完整版（基地＋第二章）／只玩基地。
- 設備位置、台詞在 `ITEMS`；連線在 `WIRES`；正式圖到貨後在 `ITEMS[i].img` 填路徑即可。
- 拖曳：手指拖到虛線圈（圈外 0.8 倍寬度內也算）；也可以點設備、再點位置。放錯提示並回到物資艙。
- 連線：從設備拖到設備，或點兩下；接錯（例如太陽能板接食物箱）給提示；電流方向：太陽能板→電池→生活艙／天線。
- 晚上：太陽能板那條線停止流動、電池條改成橘色往下（放電），生活艙和天線仍發光。
- 第 12 格「這裡是土島」：環境音停掉改成畫面變灰靜止（家長 12-06 同意）。

## 美術進度
- ✅ 2026-12-06 白天／夜晚背景定案（`art_inbox/earth/base/`）。小差異：火箭圓窗是紫藍色（火島是橘色），家長先用。
- ✅ 2026-12-06 設備 9 張（生活艙、太陽能板各有收合／展開；生活艙重生一次拿掉碟形天線和太陽能板）、物資艙、伊格尼震驚／僵住全部通過，已去背放進試玩（版本 364）。
- 背景提示詞改版（不畫虛線圈，圈圈由 App 畫；火箭畫在背景左側）：見交接對話；設備 8 張、物資艙 1 張、伊格尼震驚／僵住 2 張照下面。

## 美術提示詞（Isometric 2.5D 黏土風；單一物件、白底）
共用風格：
```
Cute isometric 2.5D game asset, soft clay-toy style, rounded chunky shapes, glossy highlights, soft studio lighting, warm pastel colors, children's mobile game, 3/4 isometric view from above, centered, single object, no text, no letters, plain white background
```
| 檔名 | 主體 |
|---|---|
| `base_ground.webp`（背景，直式 9:16，不用白底） | `isometric red sandstone desert plateau, flat open construction area in the center with faint dashed circle markers, a landed white-and-red rocket on the left with its cargo bay door open, red rock mesas and a few cacti around, warm sunny sky, vertical 9:16 mobile game background` |
| `base_ground_night.webp`（同構圖夜晚版） | 同上，改 `night time, deep blue starry sky, cool moonlight, same composition` |
| `base_habitat.webp` | `a small dome-shaped space habitat module, white and orange panels, round window, little door` |
| `base_habitat_folded.webp` | `the same space habitat module folded into a compact box, before unfolding` |
| `base_solar.webp` | `a small solar panel on a tilted stand, blue cells with white grid lines` |
| `base_solar_folded.webp` | `the same solar panel folded flat, closed` |
| `base_battery.webp` | `a chunky energy storage battery box with a green charge-level window and a cable socket` |
| `base_antenna.webp` | `a small communication satellite dish antenna on a tripod, white with orange details` |
| `base_water.webp` | `a round water storage tank with a blue water-drop symbol (no text) and a small tap` |
| `base_food.webp` | `a sturdy food storage crate with latches, carrot and bread sticker symbols (no text)` |
| `base_cargo.webp` | `an open rocket cargo bay compartment with empty shelves, metal interior` |
- 伊格尼新表情（第二章用）：震驚、僵住（另外給）。尼尼等設定圖選定後再畫探頭圖。
