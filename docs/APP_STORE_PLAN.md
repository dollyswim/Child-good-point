# App 上架規劃（2026-12-20 家長定方向）

> 家長決定（12-20）：
> - **對象**：先給自己家＋親友小範圍用（Google Play **內部測試**，不公開上架）。
> - **平台**：先 Android（Google Play），iPhone 之後再說。
> - **收費**：以後「免費＋付費解鎖內容」；**小範圍測試期間先全部免費**，付費等決定公開上架再接。
> - **網址驗證**：另開 `dollyswim.github.io` repo，放 Android 驗證檔。

## 一、做法：TWA（把現在的網站包成 Android App）
- App 內容就是現在的 GitHub Pages 網站 `https://dollyswim.github.io/Child-good-point/`，**不用重寫**。
- 以後照常推送更新，親友打開 App 就是新版，不用重新上架（只有 App 名稱、圖示、權限等外殼改了才要重新送）。
- 包裝工具：PWABuilder（網頁操作，輸入網址就能產生 Android 套件 `.aab`）。

## 二、現況盤點
| 項目 | 現況 |
|---|---|
| manifest | ✅ 有 `manifest.webmanifest`（名稱「親子集點」、直式、standalone、192／512 圖示＋svg） |
| 離線 | ✅ Service Worker 快取 |
| 備份 | ✅ 設定 → 匯出／匯入備份；7 天沒匯出首頁提醒 |
| 新手導覽、家長自訂規則獎勵 | ✅ 有 |
| 不收集資料 | ✅ CSP `connect-src 'self'`，不連外部伺服器、沒有廣告和分析工具，資料只存在手機 |
| maskable 圖示 | ❌ 沒有（Android 會把圖示裁成圓形，要留安全邊距的版本） |
| manifest 的截圖、`id`、說明 | ❌ 要補（說明現在寫「快速記錄孩子生活積分」，可改得更完整） |
| 隱私權政策網頁 | ❌ 要做（Google Play 必填，文字見第五節） |
| 驗證檔 `assetlinks.json` | ❌ 要放在 `https://dollyswim.github.io/.well-known/assetlinks.json` |

## 三、步驟（照順序）
| # | 事項 | 誰做 | 細節 |
|---|---|---|---|
| 1 | 補 App 外殼資料 | 工作對話 | maskable 圖示 512（圖案縮在中間 80% 內）、manifest 加 `id`、`screenshots`（手機直式 2～4 張）、`description`；隱私權政策頁 `privacy.html`（照第五節，不放進 SHELL 也可以） |
| 2 | 開 Google Play 開發者帳號 | 家長 | 一次 25 美元，要身分驗證（個人帳號）。之後在 Play Console 建立 App |
| 3 | 產生 Android 套件 | 家長（我可以一步步帶） | PWABuilder 輸入網址 → Android → 套件名稱建議 `io.github.dollyswim.childgoodpoint` → 下載 `.aab`、簽署金鑰（**金鑰一定要備份好，遺失就不能更新**）、`assetlinks.json` |
| 4 | 開 `dollyswim.github.io` repo、放驗證檔 | 家長建 repo、這個對話放檔案 | 檔案放 `.well-known/assetlinks.json`；repo 要有 `.nojekyll`（不然 GitHub Pages 不會發布 `.well-known` 這種點開頭的資料夾）。Play 的「App 簽署」會產生另一組 SHA-256，**兩組都要放進去** |
| 5 | 上傳到內部測試 | 家長 | Play Console → 測試 → 內部測試 → 上傳 `.aab`，用 Email 加測試者（最多 100 位），親友點邀請連結就能裝 |
| 6 | 填 Play Console 問卷 | 家長 | 內容分級；目標年齡（有勾 13 歲以下就套用「家庭政策」）；資料安全（勾「不收集、不分享資料」）；隱私權政策網址 |
| 7 | 親友試用、收回饋 | 大家 | 確認在不同手機上正常、沒有網址列（有網址列＝驗證檔沒成功） |

## 四、以後要公開上架、收費時再做
- **個人開發者帳號**：正式上架前，Google 規定要先做「封閉測試」，找足夠的測試者連續測一段時間（數量和天數以 Play Console 當時規定為準）。
- **付費解鎖**：
  - 在 Google Play 的 App 賣數位內容，**一定要用 Google Play Billing**（TWA 用 Digital Goods API），不能自己收款或轉帳。
  - 現在資料只存在手機，只記「已付費」很容易被改；要做好需要一個小伺服器向 Google 驗證購買紀錄（工程量不小）。
  - 兒童 App 付款前要有**家長門檻**（例如算一題算術），不能誘導孩子購買。
  - 建議先規劃「哪些內容以後付費」（例如之後的新島、我的家園），基本玩法維持免費。
- **通用化**：拿掉只適合我家的預設內容、補說明頁和客服信箱。
- **素材授權**：字型（jf open 粉圓 OFL）、Three.js（MIT）、Matter.js（MIT）都可商用，要在 App 裡放授權說明；AI 美術圖要確認繪圖工具允許商用；App 名稱、角色名稱不要和現有作品撞名。
- **iPhone**：要用 Capacitor 包成原生 App，每年 99 美元，Apple 可能以「只是包網頁」（審核規範 4.2）退件，要再加原生功能。

## 五、隱私權政策（草稿，家長確認後放到 `privacy.html`）

> **親子集點 隱私權政策**
>
> 最後更新：2026 年 12 月 20 日
>
> 「親子集點」（以下稱本 App）是給家長和孩子一起使用的集點冒險 App。我們非常重視孩子和家庭的隱私。
>
> **我們不收集任何個人資料**
> - 本 App 輸入的所有資料（孩子的名字、點數、紀錄、設定）**只儲存在您自己的手機裡**，不會上傳到任何伺服器，開發者也看不到。
> - 本 App 沒有廣告、沒有分析或追蹤工具，也不會和任何第三方分享資料。
> - 本 App 不需要帳號、不要求 Email、電話、位置、相機、麥克風或聯絡人等權限。
>
> **資料的保存與刪除**
> - 資料存在手機的瀏覽器儲存空間。刪除本 App 或清除儲存資料，資料就會一起刪除。
> - 您可以在「設定 → 備份」自行匯出備份檔；備份檔由您自己保管。
>
> **兒童隱私**
> - 本 App 適合家長陪同兒童使用。因為本 App 不收集任何資料，所以也不會收集兒童的個人資料。
>
> **政策變更**
> - 如果之後新增需要收集資料的功能（例如雲端同步或付費），我們會先更新本政策並在 App 內告知。
>
> **聯絡我們**
> - 如有任何問題，請來信：（家長填寫聯絡信箱）

## 六、給工作對話（第 1 步）
- 新增 maskable 圖示 `icons/icon-512-maskable.png`（`purpose: "maskable"`），manifest 加 `id`、`screenshots`、較完整的 `description`。
- 新增 `privacy.html`（照第五節文字，聯絡信箱等家長提供），設定頁加「隱私權政策」連結。
- 照升版流程（升 `APP_VERSION`、`CACHE`、跑測試）。
