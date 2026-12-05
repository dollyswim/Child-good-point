# 實驗資料夾（不屬於 App）

這裡放**還沒接進 App** 的獨立測試版，給家長和孩子在手機上試玩、驗收用。
- 不在 `sw.js` 的 `SHELL`；Service Worker 對 `/labs/` 底下的網址直接放行、不快取（2026-12-05），不會影響 App 的離線快取。
- App 的程式不會讀這裡的任何檔案。

| 資料夾 | 內容 | 測試網址 |
|---|---|---|
| `flight-v03/` | 飛行學院 V0.3 原型（家長 2026-12-05 提供的原始碼，`dist/` 原樣放入；原始說明見 `README_SOURCE.md`）。V0.2 的實機紀錄見 `docs/earth/EARTH_PLAN_V0.2.md` 第七節 | https://dollyswim.github.io/Child-good-point/labs/flight-v03/?test=1 |

- `flight-v03` 首頁的「查看測試報告」連結原本就指向不存在的 `test-report.html`（原始碼說明已註明），點了會顯示 404，不影響遊玩。
- V0.3 原型的 `tests/` 是給原開發目錄用的（路徑指向 `dist/`），沒有放進來。
