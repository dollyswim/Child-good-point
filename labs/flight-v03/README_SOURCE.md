# 木島飛行學院 V0.3 原始碼交接

這是獨立開發目錄的未部署快照。匯出時該站沒有已儲存的網站版本；版本比對以 SOURCE-MANIFEST.json 的檔案雜湊為準。飛行、隧道與飛機模型沿用 V0.2 的 gentle-turn-1 和 whole-aircraft-plus-margin。

## 1. 目錄

| 檔案或目錄 | 用途 |
| --- | --- |
| `dist/index.html`、`ui.css` | 遊戲入口、HUD、搖桿、測試面板及對話框 |
| `dist/app.js` | 入口模組、控制器、遊戲狀態、攝影機、WebGL 繪製、效能統計與下載 |
| `dist/flight.js`、`tunnel.js` | 航線、操控、金環、重試與隧道偏離判定 |
| `dist/aircraft.js`、`world.js` | 飛機與三段飛行場景的建模、材質及動畫 |
| `dist/cover.webp`、`dist/vendor/` | 封面插畫、實際使用的 Three.js 模組及 MIT 授權 |
| `.openai/hosting.json` | 此版本原有的 Sites 靜態網站設定，發佈目錄為 `dist` |
| `third_party/three/` | 對應官方 npm 套件的完整核心 `src/`、可讀 `build/three.module.js`、套件說明檔與授權 |
| `SOURCE-MANIFEST.json`、`DEPENDENCIES.json` | 專案來源、原始檔雜湊、引擎版本及官方套件完整性值 |
| `build.py`、`package.json` | 本次交接附上的靜態建置工具與 ES module 中繼資料 |
| `tools/airframe-bounds.mjs`、`tests/` | 重新計算飛機部位外框、回歸檢查；工具的匯入路徑已改為 ZIP 內的相對路徑 |

V0.3 另有 `dist/record.js`，負責場次 ID、起飛與全螢幕事件時間、搖桿統計及每點挑戰摘要；可執行 `node tests/record-test.mjs` 檢查其紀錄行為。未完成項目：此快照首頁的「查看測試報告」指向尚未產生的 `test-report.html`，開啟該連結會顯示 404，遊戲啟動與遊玩不讀取它。V0.3 的 Android 兒童實機驗收尚未完成。

這是直接編輯原生 JavaScript 模組的靜態專案。`dist/` 是原開發目錄名稱，裡面的遊戲 JS 同時是編輯來源與瀏覽器入口，沒有另外的 TypeScript 或打包器專案。遊戲使用隨附的 Three.js r160（npm 0.160.0），無須 CDN 或 npm 安裝。

## 2. 本機啟動

將整個 ZIP 解壓。如果 Windows 解壓工具回報路徑過長，可選較短的目的路徑，例如 `C:\wood`。在有 `README.md` 和 `build.py` 的目錄開啟終端機。使用 Python 3.8 以上與支援 WebGL 的現代瀏覽器。Windows 若使用 Python 啟動器，可將以下 `python` 改為 `py -3`。

```sh
python build.py --verify
python -m http.server 8080 --directory dist
```

在瀏覽器開啟 <http://localhost:8080/?test=1>。手機與電腦在同一個可互連的 Wi-Fi 時，可將 `localhost` 換為電腦的區網 IP。直接雙擊 HTML 的 `file://` 模式可能阻擋 ES modules。停止伺服器可按 Ctrl+C。

## 3. 建置與部署

```sh
python build.py --output build
python -m http.server 8080 --directory build
```

使用新目錄或空目錄作為目的地。建置將遊戲檔及必要素材原樣放到輸出目錄，無須下載任何套件。上傳 `build/` 的**內容**到靜態主機；讓 `index.html` 位於公開目錄入口，保留模組相對路徑，並讓 JS 使用 JavaScript MIME 類型。也可以按原設定直接部署 `dist/`。自己新建網站時，以自己的新專案綁定主機；原設定內的 project ID 屬於木島測試站。本次附上的 `package.json` 供工具辨識 ES module，不需要執行 npm build。可選擇用 Node.js 22+ 執行 `node tests/constant-inputs.mjs`，測試會將觀察值寫到 `tests/constant-inputs.json`。

## 4. 飛行手感、搖桿與攝影機

世界單位為公尺，向前為 −Z；`dist/flight.js` 的 `advance` 和 `stepFlight` 是 gentle-turn-1 的實作。`SPEED=11` m/s，`TURN_RATE=0.60` rad/s，`CLIMB_RATE=5.1` m/s；左右航向限制為 ±0.99 rad，橫向範圍 ±37 m，高度 6.4–24 m。左右前 5% 是中心死區。超出後，設 `t=(abs(x)-0.05)/0.95`，有效轉向為 `sign(x)*t*(0.58+0.42*t)`。上推爬升、下拉下降。側傾目標為有效左右輸入乘 −0.61，俯仰目標為上下輸入乘 0.33，以指數平滑回正；鬆手後航向不歸零。遊戲自動向前，不自動跟隨航線轉彎。

`dist/app.js` 的 `steer`、`steerAxes` 及搖桿的 Pointer Events 處理指尖、滑鼠與鍵盤輸入。直式搖桿為 140 CSS px，位移行程取直徑的 31%，可在 `ui.css` 與 `steer` 核對。`pose` 更新飛機姿態及第三人稱攝影機，依近期飛行軌跡平滑跟隨，隧道內會調整鏡位。鏡位計算不改動飛機航向。

## 5. 三座檢查點與重試

`dist/flight.js` 的 `knots`、`coursePoint` 定義長 300 m 的路線，`gates` 依序放在下列位置。三座金環的通過半徑都是 4.5 m。

| 金環 | 航線比例 | 世界座標 (x, y, z)，m | 重試起點 |
| --- | ---: | --- | ---: |
| 1 | 0.235 | (14, 17.3, −70.5) | 0% |
| 2 | 0.520 | (−13, 8.6, −156) | 32% |
| 3 | 1.000 | (−11, 12.2, −300) | 60.5% |

每個模擬小步只處理當前金環。跨過其 Z 平面時線性插值出交點，交點與環心的 XY 距離必須小於 4.5 m。恰等於半徑也算錯過。失敗後進入 `missed`，按重試才由當段進場處重新開始，之前通過的金環保留。必須依序取得三點且飛行狀態為 `won` 才通關。

## 6. 彩虹隧道

`dist/tunnel.js` 的 `buildTunnelCheck` 與場景共用幾何參數。隧道路段為 67%–93%，中線切成 46 段。主體判定半徑 = 軌道半徑 6.57 + 外緣 0.31 + 修正空間 1 = 7.88 m。出入口另依彩虹外圈半徑加相同安全距離。檢查依飛機航向、俯仰與側傾旋轉的分部外框，涵蓋機身、左右翼、機尾、輪組與螺旋槳掃掠範圍。只要任一部位仍接觸保護範圍，玩家就能修正航向；全部離開側界才記 `tunnel` 失敗。入口前及正向出口後不套用側向偏離處罰。這是有容差的分部外框判定。

## 7. 更換飛機、場景與素材

`aircraft.js` 的 `createAircraft(THREE)` 產生機身與可單獨旋轉的螺旋槳，回傳 `{model, update}`。改飛機輪廓後可執行 `node tools/airframe-bounds.mjs`，依結果重新核對 `tunnel.js` 的部位外框。換成完全不同的模型時，工具內分組規則也需與新模型對應。

`world.js` 的 `createWorld(THREE,scene,route)` 建立森林地形、樹木、河流、瀑布及彎曲隧道，`update` 處理簡化動畫。樹石等重複物件共用幾何與實例，彩虹曲線網格預先建立。要替換封面，改 `cover.webp`；介面圖形在 HTML 與 CSS，流水和環面標籤等紋理由程式生成。更換額外外部模型或貼圖時需要自行加入載入、記憶體統計及卸載流程。現有遊戲可只靠 ZIP 中檔案啟動。

## 8. 效能與紀錄匯出

使用 `?test=1` 或首頁測試模式開關，飛行中可讀取 FPS、平均 FPS、draw calls、三角面數、幾何緩衝與貼圖大小、繪圖尺寸及載入時間。`app.js` 的 `updateStats`、`statsSnapshot`、`sceneInventory`、`resourceSizes` 負責收集。尺寸自適應以約半秒視窗檢測 FPS，持續偏低時降低像素比。網路回應 bytes 與 GPU 資源是不同欄位，快取或壓縮會影響回應數據。

暫停、錯過金環或通關時可從遊戲按鈕下載 JSON。`checkpointResults` 含檢查點序號、成敗、原因、距離與遊戲時間。金環距離為交越點到環心的距離；隧道距離是判定偏離時的中線距離。V0.3 在進入準備時建立 sessionId；同場重試與重複匯出沿用同一 ID。exportState 是匯出時狀態，outcome 區分 completed、incomplete、exited。正式飛行與準備試動各自記錄首次輸入時間與累計毫秒；全螢幕請求、結果與變更事件有獨立時間。測試模式下回首頁還可匯出上一場。

## 9. 離場與資源釋放

暫停或等待重試會取消飛行動畫排程並清空輸入，仍保留場景供續玩。從遊戲按鈕退出或通關時，`release` 會取消排程，移除本次畫布的 context-lost 監聽器，釋放實例、幾何、材質、貼圖、renderer 和 WebGL context，再移除 canvas。`pagehide` 也會走離場流程。頁面層級的輸入與選單事件在模組載入時註冊一次，隨文件卸載消失。內嵌整合時，先完成遊戲退出，再卸載 iframe 或 WebView。可用 `rendererAlive`、`rafActive`、`sessionsStarted`、`sessionsDisposed`、`cleanup` 驗證。

## 10. 與親子集點冒險 App 的介面

此版本現有的公開 JS 介面為唯讀 `window.woodFlight.snapshot()`。遊戲自行綁定 HTML 按鈕，沒有匯出的 `init/pause/resume/destroy` SDK，也沒有預先綁定的通關回呼。宿主可使用同源 iframe 保留原操作流程，或在自己後續的整合版本明確增加訊息橋接。跨來源 iframe 不能直接存取內頁的 DOM 或 `woodFlight`。瀏覽器可能要求玩家的真實手勢才能全螢幕，內嵌時也需允許 fullscreen。

| 宿主動作 | 原型現有入口 |
| --- | --- |
| 初始化 | 載入 `index.html?test=1`，模組註冊事件。全螢幕用 `#startBtn`，一般畫面用 `#windowedBtn`。等待 preparing 狀態的 `#prepareReadyBtn` 可用，由玩家確認後倒數 3、2、1 才進入 flying；準備中亦可用 `#prepExitBtn` 退出。 |
| 暫停、恢復 | 飛行中點 `#pauseBtn`；暫停視窗按 `[data-action="resume"]` |
| 重試 | 失敗視窗按 `[data-action="retry"]` |
| 退出 | 暫停或失敗視窗按 `[data-action="exit"]`，回到首頁後卸載 |
| 取得結果 | 讀取快照，正式通關需 `state === 'finished' && won === true && passed === 3` |

以下是宿主整合示意，獎勵發放由宿主自行實作。將它接到宿主已有的狀態輪詢；離場或卸載時清除輪詢。每次新飛行應以不同嘗試識別碼進行冪等處理，避免連續讀取同一個結果重複發獎。

```js
function readFlightResult(frame) {
  const result = frame.contentWindow?.woodFlight?.snapshot();
  if (result?.state !== 'finished' || !result.won || result.passed !== 3) return null;
  return { passed: result.passed, elapsedSeconds: result.elapsed, checkpointResults: result.checkpointResults };
}
```

宿主可從快照取 sessionId 作為通關入帳的去重鍵。準備與倒數狀態不進行飛行判定。收到離場、暫停或 incomplete 時不發獎；等待重試的紀錄仍屬同場，之後有可能完成。
