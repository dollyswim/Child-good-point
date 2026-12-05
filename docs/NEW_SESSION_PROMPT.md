# 新對話開場訊息（複製其中一段，貼到新的 Claude Code 對話）

## A. 接手開發（一般進度）

```
請接手「親子集點冒險 App」（repo：dollyswim/Child-good-point，直接在 main 開發與推送：先 git pull，再 git push origin main）。
開始前請先讀：
1. CLAUDE.md（工作規則）
2. docs/HANDOFF.md 第 0、1 節（現況、固定流程、待辦、容易踩到的地方）
3. 需要時再看 PROJECT_SPEC.md、docs/fire/FIRE_ISLAND_PLAN.md、docs/fire/BATCH6_STORYBOARD.md、docs/ACCEPTANCE_CHECKLIST.md

請全程用繁體中文回覆；詳細回答前先釐清方向，需要我決定的事用可點選的選擇題（附建議選項）。
每次修改要升版本號（js/app.js 的 APP_VERSION、sw.js 的 CACHE）、跑 npm test 與 npm run test:e2e（約 15 分鐘，放背景跑），推到 main 後用繁體中文回報：修改檔案、新增功能、測試結果、已知問題、下一步。

目前版本 2026.12.04-334（快取 cgp-shell-v344）。金島、木島、水島已開放。
火島第 1～6 批（第 0～100 格、火箭搶修隊、安全發射、火島通關）已全部完成，但還沒開放給孩子（js/game.js 的 FIRE_OPEN = false），等我在手機驗收（docs/ACCEPTANCE_CHECKLIST.md 5b 節）後再打開。
土島還沒規劃，素材整理在 docs/earth/EARTH_OPENING_BRIEF.md。
讀完後先簡短告訴我你理解的現況，再問我下一步要做什麼。
```

## B. 規劃土島劇情草稿

```
請幫我規劃「親子集點冒險 App」土島的劇情草稿（repo：dollyswim/Child-good-point）。
請先讀：
1. CLAUDE.md（工作規則）
2. docs/earth/EARTH_OPENING_BRIEF.md（火島結尾、留下的伏筆、我說過的土島構想、要先問我的問題）
3. 需要時再看 docs/fire/FIRE_ISLAND_SPEC.md（火島規格，土島的規格要比照它的格式）、docs/fire/BATCH6_STORYBOARD.md（火島最後一幕的逐字台詞）、PROJECT_SPEC.md 的 Phase 6

這一階段只寫劇情草稿，不寫程式、不做美術。
請全程用繁體中文；先用可點選的選擇題問我 EARTH_OPENING_BRIEF.md 第 6 節的問題（每題附建議選項，一次最多 4 題），
我回答後再寫土島草稿：故事核心與主題、角色、第 0～100 格大綱、主線關卡（格號、內容、互動）、開場（火箭降落土島）與結尾（接回金島），
寫在 docs/earth/EARTH_STORY_DRAFT.md 並推到 main，再請我審。
```
