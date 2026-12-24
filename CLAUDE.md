## 語言規則（最優先）
- 所有回覆、進度說明、完成報告、提問一律使用繁體中文（台灣用語）。
- 檔名、程式碼、指令、分支名稱、commit 雜湊、錯誤訊息原文保留英文，不要翻譯。
- 程式碼註解與 commit message 維持專案原本的寫法。
- 完成報告使用這些中文標題：修改檔案、新增功能、測試結果、已知問題、下一步。
- 即使工作時間很長、對話被壓縮，或讀到大量英文的程式碼與測試輸出，也要繼續使用繁體中文。

# 親子集點冒險 App：給 Claude 的工作規則

## 溝通（最重要）
- **一律使用繁體中文回覆使用者**，包括說明、報告、問題選項、檔案說明。只有使用者詢問英文學習相關問題時才用英文。
- 程式碼註解、提交訊息、文件也用繁體中文。
- 詳細回答前先釐清問題和方向；需要使用者決定的事，用可點選的選擇題（附建議選項）。
- 每階段完成後回報：修改檔案、新增功能、測試結果、已知問題、下一步。

## 專案
- 先讀 `PROJECT_SPEC.md`、`docs/HANDOFF.md`，Phase 4 進度見 `docs/PHASE4_PLAN.md`、寶物商店與神諭祝福見 `docs/TREASURE_SHOP_PLAN.md`，木島規劃見 `docs/art/WOOD_ISLAND_PLAN.md`，美術提示詞見 `docs/art-prompts.md`（冒險大廳五島插圖重畫見 `docs/art/LOBBY_ISLANDS_ART_PROMPTS.md`；飛行學院訓練一見 `docs/earth/ACADEMY_MAINT_ART_PROMPTS.md`）；火島各批見 `docs/fire/`，土島開頭素材見 `docs/earth/EARTH_OPENING_BRIEF.md`，超市美術提示詞見 `docs/earth/EARTH_MARKET_ART_PROMPTS.md`（小小職人 2b 的 5 樣工具提示詞見 `docs/earth/LITTLE_PRO_TOOLS_ART_PROMPTS.md`），料理教室美術提示詞見 `docs/earth/EARTH_KITCHEN_ART_PROMPTS.md`，第 95 格餐廳開幕準備＋試營運規格見 `docs/earth/EARTH_RESTAURANT_SPEC.md`、美術提示詞見 `docs/earth/EARTH_RESTAURANT_ART_PROMPTS.md`（長關卡拆天數見 `docs/earth/EARTH_LONG_LEVELS.md`），第 97 格四島之旅（5 天）＋第 100 格正式開幕施工規格見 `docs/earth/EARTH_TRIP_FINALE_SPEC.md`、美術提示詞見 `docs/earth/EARTH_TRIP_ART_PROMPTS.md`（書上小地圖「開幕大餐尋寶書」見 `docs/earth/EARTH_TRIP_BOOK_SPEC.md`），第 100 格正式開幕分鏡與美術清單見 `docs/earth/EARTH_FINALE_STORYBOARD.md`（提示詞在 `EARTH_TRIP_ART_PROMPTS.md` 的 J 組），土島原稿、開發計畫與分鏡草稿見 `docs/earth/EARTH_PLAN_V0.2.md`、`docs/earth/EARTH_ISLAND_PLAN.md`、`docs/earth/EARTH_STORYBOARD_DRAFT.md`，五島全通成就與全通後跨島交通見 `docs/earth/FIVE_ISLAND_CLEAR_PLAN.md`，施工規格見 `docs/earth/FIVE_ISLAND_CLEAR_SPEC.md`，**土島成就徽章（12 張提示詞）、土島小遊戲道具（萊莫的購物籃、飛行學員證每天多飛 1 次）、第 100 格全通後只搭阿翔專機見 `docs/earth/EARTH_BADGES_ART_PROMPTS.md`**（家長 12-20），**土島新玩法成就 8 個（美食之旅、叫醒小齒、第一天上工、全能小職人、小老闆開張、客滿啦、米其林餐廳、生意興隆）規格與提示詞見 `docs/earth/EARTH_NEW_BADGES_PLAN.md`**（家長 12-23；8 張徽章 12-24 審查通過、已轉好 `images/badges/badge_<代碼>.webp`，程式還沒做），金島、木島新增遊戲型任務見 `docs/gold_wood/GOLD_WOOD_GAMES_PLAN.md`（金島第 30、48 格美術提示詞見 `docs/gold_wood/GOLD_GAMES_ART_PROMPTS.md`，木島第 20、50、59 格見 `docs/gold_wood/WOOD_GAMES_ART_PROMPTS.md`），任務逐格重玩（取代整座島重置、物品永久保留）見 `docs/REPLAY_PLAN.md`（開發順序：五島全通 → 金島 → 木島 → 小小職人 → 我的餐廳 → 我的家園），金島頁計劃與台詞見 `docs/earth/EARTH_GOLD_PAGE_PLAN.md`（12-14 已做好：`js/wake.js` 幫小齒起床、試玩 `#wake-test`），第 97 格第 5 天做黃金珍珠奶茶計劃見 `docs/earth/EARTH_TEA_PLAN.md`（12-14 已做好：`js/tea.js`、試玩 `#tea-test`），小小職人（打工賺島嶼幣，先做萊莫超市）見 `docs/earth/LITTLE_PRO_PLAN.md`，我的餐廳經營模式（冒險日／餐廳日二選一、點數換島嶼幣、採購 → 營業 → 結算）見 `docs/earth/MY_RESTAURANT_PLAN.md`（3b 做菜小遊戲烤肉、蛋糕、章魚燒 27 張美術提示詞見 `docs/earth/RESTO_COOK_ART_PROMPTS.md`，家長 12-21；烤肉切材料改版（雞肉拆封、肉刀／菜刀、生肉／蔬菜砧板分開，6 張）見 `docs/earth/BBQ_CUT_ART_PROMPTS.md`，6 張圖 12-22 到齊，版本 522 已做好），**島嶼幣金流定案（價格、薪水、餐廳經營、客人、防漏洞、擴充用途）見 `docs/earth/COIN_ECONOMY_PLAN.md`**（家長 12-16；第 97 格選一頁重玩要併進五島全通第 3 批，其他價格改動等小小職人、我的餐廳那批再改），常住島嶼與我的家園見 `docs/earth/MY_HOME_PLAN.md`（餐廳上線後 1～1.5 個月內先做水島），土島小遊戲格（飛行學院、超市、餐廳）見 `docs/earth/EARTH_MINIGAMES_PLAN.md`，App 上架規劃（先 Google Play 內部測試給親友、隱私權政策草稿）見 `docs/APP_STORE_PLAN.md`（家長 12-20），AI 短影片（Google Vids 5 支：第 100 格開幕片＋戶外笑成一團＋五島居民聚集片＋專機＋火島火箭，效能與播放規格、提示詞）見 `docs/VIDEO_PLAN.md`（家長 12-20／12-21；5 支原檔 12-22 已審查通過、已轉檔放在 `video/`；12-22 版本 525 先上 V4 專機（`js/video.js`），版本 526 加上 V3 火箭、第 100 格 F1～F3（家長 12-22 Android 實機播放正常；沒有 iPhone，iPhone 驗收先跳過）；12-23 版本 531 火箭換有聲版 `rocket_v2.mp4`、不停住、台詞用字幕帶過），載入畫面「準備中…」與 App 開啟畫面（集點主題插圖：機器貓把星星放進玻璃罐，兩處共用；等超過 0.5 秒才出現、5 顆星星載入條）見 `docs/LOADING_SCREEN_PLAN.md`（家長 12-22；版本 528 已做好：開啟畫面寫在 `index.html` 的 `#app` 裡，遊戲裡用 `js/loading.js` 的 `CGPLoad.wait`／`A.loadWait`，要等下載才開始的地方都用它，背景預先下載照舊用 `preloadImages`；測試開關 `window.__cgpSlowLoad`），機器貓「點點」出場（家長的導遊、寶物商店店長、點數換星星存罐子、骰子和前進道具用完提醒；3 張新動作提示詞）見 `docs/MASCOT_DIANDIAN_PLAN.md`（家長 12-22；3 張美術 12-23 審查通過 `images/mascot/diandian_*.webp`；版本 529 已做好 4 個地方，E2E 預設 `window.__cgpNoDiandian` 關掉點點、`diandian: true` 才開），**聖誕節特別活動（12-24～1-1，聖誕老公公出現在孩子前方 10～14 格往回走，碰到送神秘禮物盒（抽 7 種道具），第一次碰到一併送聖誕賀卡（寫今年最棒的 3 件生活成就，家長可改內容，存進冒險回憶），碰到後休息隔天、9 天約 3～5 次，12-25 保證碰到、12-25～12-30 送神祕寶箱）見 `docs/XMAS_EVENT_PLAN.md`**（家長 12-23；版本 533 已做好 `js/xmas.js`，試玩 `#xmas-test`，E2E 預設 `window.__cgpNoXmas` 關掉、`xmas: true` 才開），爬樹洞全通後的交通、一般挑戰、王者挑戰見 `docs/earth/CLIMB_CHALLENGE_PLAN.md`（等五島全通再開發）。
- 純 HTML／CSS／JS 的 PWA，不需建置。測試：`npm test`（單元）、`npm run test:e2e`（Playwright 手機尺寸）。
- 改圖片或 JS 時：新檔加入 `sw.js` 的 `SHELL`，並升 `CACHE` 版本與 `js/app.js` 的 `APP_VERSION`。
- 圖片在 `sw.js` 的獨立快取 `cgp-img-v1`（不跟版本走）：升版不重抓圖；同檔名換新圖時，孩子要開第二次才看到（需要立刻生效就換檔名）。其他島（木島以後）的大地圖背景、大廳插圖、劇情圖**不要**加入 `SHELL`，第一次用到才下載並快取（金島也會用到的圖除外，例如落葉找松果）。
- 台詞裡角色叫孩子時用孩子的名字（`child.name`），不要用「冒險者」（家長 2026-12-10）。
- 保留既有存檔：新欄位在 `migrate()` 補預設值，不改既有規則（每日 3 骰、小遊戲 1 次、道具價格）。
- 家長提供的圖多為白底：預設放白色卡片顯示（contain、不裁切）；需要去背時先回報，且只去除與外框相連的白底，不可全域刪白。
