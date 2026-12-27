// 資料層單元測試：node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.__cgpWaterClosed = true;   // 2026-11-19 水島正式開放；舊測試以「水島沒開」為前提（成就數、商店商品、換島順序），需要水島的測試自己 registerBoard
const { Store, memoryStorage, migrate, STORAGE_KEY, memorySnapBackend, STORAGE_WARN_CHARS } = require('../js/store.js');
globalThis.__cgpNoStarter = true;   // 舊案例不含新手禮；新手禮在最後的專門測試打開

/** 建立可控制時間的 Store */
function makeStore(dateStr = '2026-11-06T10:00:00', storage = memoryStorage()) {
  const clock = { t: new Date(dateStr).getTime() };
  const store = new Store({ storage, seed: false, now: () => new Date(clock.t) });
  return { store, clock, storage, setDate: (s) => { clock.t = new Date(s).getTime(); } };
}

test('案例 A：起始 100，今日 +20、-5 → 總點數 115、今日 +15', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: '小安', startPoints: 100 });
  const plus = store.addItem({ kind: 'bonus', name: '大加分', points: 20 });
  const minus = store.addItem({ kind: 'penalty', name: '違反約定', points: 5 });
  assert.equal(store.getTotal(c.id), 100);
  assert.equal(store.getTodayNet(c.id), 0, '起始點數不算今日得分');
  store.recordItem(c.id, plus.id);
  const r = store.recordItem(c.id, minus.id);
  assert.equal(r.points, -5, '扣分以負數保存');
  assert.equal(store.getTotal(c.id), 115);
  assert.equal(store.getTodayNet(c.id), 15);
});

test('今日淨得分：+20、+10、-5 → +25，昨天的紀錄不算', () => {
  const { store, setDate } = makeStore('2026-11-05T20:00:00');
  const c = store.addChild({ name: 'A' });
  const p20 = store.addItem({ kind: 'bonus', name: 'p20', points: 20 });
  const p10 = store.addItem({ kind: 'bonus', name: 'p10', points: 10 });
  const m5 = store.addItem({ kind: 'penalty', name: 'm5', points: -5 });
  store.recordItem(c.id, p10.id); // 昨天
  setDate('2026-11-06T08:00:00');
  store.recordItem(c.id, p20.id);
  store.recordItem(c.id, p10.id);
  store.recordItem(c.id, m5.id);
  assert.equal(store.getTodayNet(c.id), 25);
  assert.equal(store.getTotal(c.id), 35);
});

test('案例 B：共同任務 A 完成，B 不得同步完成', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: '小安' });
  const b = store.addChild({ name: '小樂' });
  const task = store.addItem({ kind: 'task', name: '刷牙', points: 5, childIds: [a.id, b.id], frequency: { type: 'daily' } });
  assert.equal(store.getItems('task').length, 1, '任務只建立一次');
  assert.equal(store.getTodayTasks(a.id).length, 1);
  assert.equal(store.getTodayTasks(b.id).length, 1);

  store.completeTask(a.id, task.id);
  assert.equal(store.getTaskStatus(a.id, task).doneToday, true);
  assert.equal(store.getTaskStatus(b.id, task).doneToday, false);
  assert.equal(store.getTodayNet(a.id), 5);
  assert.equal(store.getTodayNet(b.id), 0);
  assert.throws(() => store.completeTask(a.id, task.id), /今天已完成/);
});

test('專屬任務只出現在指定孩子；全部孩子任務包含之後新增的孩子', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A' });
  const b = store.addChild({ name: 'B' });
  store.addItem({ kind: 'task', name: '只給A', points: 3, childIds: [a.id] });
  store.addItem({ kind: 'task', name: '全部', points: 3, childIds: 'all' });
  const c = store.addChild({ name: 'C' });
  assert.deepEqual(store.getTodayTasks(a.id).map(x => x.task.name), ['只給A', '全部']);
  assert.deepEqual(store.getTodayTasks(b.id).map(x => x.task.name), ['全部']);
  assert.deepEqual(store.getTodayTasks(c.id).map(x => x.task.name), ['全部']);
  assert.throws(() => store.addItem({ kind: 'task', name: 'x', points: 1, childIds: [] }), /至少選擇一位/);
});

test('案例 C：點錯 +10 後撤銷，總點數與今日得分恢復，紀錄同步', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: '小安', startPoints: 50 });
  const p5 = store.addItem({ kind: 'bonus', name: '整理書包', points: 5 });
  const p10 = store.addItem({ kind: 'bonus', name: '完成功課', points: 10 });
  store.recordItem(c.id, p5.id);
  const before = { total: store.getTotal(c.id), net: store.getTodayNet(c.id), n: store.getRecords(c.id).length };
  store.recordItem(c.id, p10.id);
  assert.equal(store.getTotal(c.id), 65);
  const undone = store.undoLast(c.id);
  assert.equal(undone.name, '完成功課');
  assert.equal(store.getTotal(c.id), before.total);
  assert.equal(store.getTodayNet(c.id), before.net);
  assert.equal(store.getRecords(c.id).length, before.n);
});

test('撤銷只影響該孩子；撤銷任務會讓任務恢復未完成', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A' });
  const b = store.addChild({ name: 'B' });
  const t = store.addItem({ kind: 'task', name: '刷牙', points: 5 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 3 });
  store.completeTask(a.id, t.id);
  store.recordItem(b.id, p.id);
  store.undoLast(a.id);
  assert.equal(store.getTaskStatus(a.id, t).doneToday, false);
  assert.equal(store.getTotal(b.id), 3);
  assert.equal(store.undoLast(a.id), null);
});

test('案例 D：重新載入（同一 storage）資料保留', () => {
  const storage = memoryStorage();
  const { store } = makeStore('2026-11-06T10:00:00', storage);
  const c = store.addChild({ name: '小安', startPoints: 100 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 20 });
  store.recordItem(c.id, p.id);
  const reopened = new Store({ storage, seed: false, now: () => new Date('2026-11-06T12:00:00') });
  assert.equal(reopened.getChildren().length, 1);
  assert.equal(reopened.getTotal(c.id), 120);
  assert.equal(reopened.getTodayNet(c.id), 20);
});

test('任務頻率：每日、平日、週末、指定星期', () => {
  const { store, setDate } = makeStore('2026-11-06T10:00:00'); // 2026-11-06 是週五
  const c = store.addChild({ name: 'A' });
  store.addItem({ kind: 'task', name: '每日', points: 1, frequency: { type: 'daily' } });
  store.addItem({ kind: 'task', name: '平日', points: 1, frequency: { type: 'weekdays' } });
  store.addItem({ kind: 'task', name: '週末', points: 1, frequency: { type: 'weekends' } });
  store.addItem({ kind: 'task', name: '一三', points: 1, frequency: { type: 'days', days: [1, 3] } });
  const names = () => store.getTodayTasks(c.id).map(x => x.task.name);
  assert.deepEqual(names(), ['每日', '平日']);
  setDate('2026-11-07T10:00:00'); // 週六
  assert.deepEqual(names(), ['每日', '週末']);
  setDate('2026-11-09T10:00:00'); // 週一
  assert.deepEqual(names(), ['每日', '平日', '一三']);
});

test('任務頻率：每週 N 次（每天最多一次、週一重置）', () => {
  const { store, setDate } = makeStore('2026-11-02T10:00:00'); // 週一
  const c = store.addChild({ name: 'A' });
  const t = store.addItem({ kind: 'task', name: '運動', points: 5, frequency: { type: 'weeklyN', n: 2 } });
  store.completeTask(c.id, t.id);
  assert.equal(store.getTaskStatus(c.id, t).label, '本週 1/2');
  setDate('2026-11-03T10:00:00');
  assert.equal(store.getTaskStatus(c.id, t).canComplete, true);
  store.completeTask(c.id, t.id);
  setDate('2026-11-04T10:00:00');
  const s = store.getTaskStatus(c.id, t);
  assert.equal(s.canComplete, false);
  assert.equal(s.visible, true);
  assert.throws(() => store.completeTask(c.id, t.id));
  setDate('2026-11-09T10:00:00'); // 下週一
  assert.equal(store.getTaskStatus(c.id, t).canComplete, true);
  assert.equal(store.getTaskStatus(c.id, t).weekCount, 0);
});

test('任務頻率：單次（完成後隔天消失）', () => {
  const { store, setDate } = makeStore();
  const c = store.addChild({ name: 'A' });
  const t = store.addItem({ kind: 'task', name: '打預防針', points: 20, frequency: { type: 'once' } });
  store.completeTask(c.id, t.id);
  assert.equal(store.getTodayTasks(c.id).length, 1, '當天仍顯示已完成');
  setDate('2026-11-07T10:00:00');
  assert.equal(store.getTodayTasks(c.id).length, 0);
});

test('取消今日任務完成', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: 'A' });
  const t = store.addItem({ kind: 'task', name: '刷牙', points: 5 });
  store.completeTask(c.id, t.id);
  store.uncompleteTask(c.id, t.id);
  assert.equal(store.getTodayNet(c.id), 0);
  assert.equal(store.getTaskStatus(c.id, t).doneToday, false);
});

test('現實獎勵：扣總點數、不影響今日淨得分、留下紀錄、點數不足不可兌換', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: 'A', startPoints: 40 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 10 });
  const r = store.addReward({ name: '看卡通', cost: 30 });
  const big = store.addReward({ name: '玩具', cost: 999 });
  store.recordItem(c.id, p.id);
  const rec = store.redeemReward(c.id, r.id);
  assert.equal(rec.type, 'reward');
  assert.equal(rec.points, -30);
  assert.equal(rec.name, '看卡通');
  assert.equal(rec.date, '2026-11-06');
  assert.equal(store.getTotal(c.id), 20);
  assert.equal(store.getTodayNet(c.id), 10);
  assert.throws(() => store.redeemReward(c.id, big.id), /點數不足/);
});

test('刪除孩子：一併刪除其紀錄並從指定任務移除', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A' });
  const b = store.addChild({ name: 'B' });
  const t = store.addItem({ kind: 'task', name: 't', points: 1, childIds: [a.id, b.id] });
  store.completeTask(a.id, t.id);
  store.completeTask(b.id, t.id);
  store.deleteChild(a.id);
  assert.deepEqual(store.getItem(t.id).childIds, [b.id]);
  assert.equal(store.data.records.length, 1);
  assert.equal(store.getTotal(b.id), 1);
});

test('刪除規則項目後，歷史紀錄保留', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: 'A' });
  const p = store.addItem({ kind: 'bonus', name: '幫忙', points: 5 });
  store.recordItem(c.id, p.id);
  store.deleteItem(p.id);
  assert.equal(store.getRecords(c.id)[0].name, '幫忙');
  assert.equal(store.getTotal(c.id), 5);
});

test('備份與還原：匯出後匯入可完整還原', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: '小安', startPoints: 100 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 20 });
  store.recordItem(c.id, p.id);
  const json = store.exportJSON();

  const other = makeStore().store;
  other.importJSON(json);
  assert.equal(other.getTotal(c.id), 120);
  assert.equal(other.getTodayNet(c.id), 20);
  assert.throws(() => other.importJSON('not json'), /有效的 JSON/);
  assert.throws(() => other.importJSON('{"foo":1}'), /備份檔/);
  assert.equal(other.getTotal(c.id), 120, '匯入失敗不影響現有資料');
});

test('遷移：無版本號的舊資料可讀入；較新版本會拒絕；損毀資料會保留備份', () => {
  const d = migrate({ children: [{ id: 'c1', name: 'A', startPoints: '7' }], records: [{ id: 'r', childId: 'c1', type: 'bonus', points: 3, date: '2026-11-06', ts: 1 }] });
  assert.equal(d.schemaVersion, 1);
  assert.equal(d.children[0].startPoints, 7);
  assert.deepEqual(d.items, []);
  assert.throws(() => migrate({ schemaVersion: 99, children: [] }), /較新版本/);

  const saved = {};
  const storage = memoryStorage();
  const spy = { getItem: storage.getItem, removeItem: storage.removeItem,
    setItem: (k, v) => { saved[k] = v; storage.setItem(k, v); } };
  spy.setItem(STORAGE_KEY, '{broken');
  const s = new Store({ storage: spy, seed: false });
  assert.equal(s.getChildren().length, 0);
  const backupKey = Object.keys(saved).find(k => k.startsWith(STORAGE_KEY + '-corrupt-'));
  assert.ok(backupKey, '損毀資料另存備份');
  assert.equal(saved[backupKey], '{broken');
});

test('首次使用會放入範例規則', () => {
  const s = new Store({ storage: memoryStorage() });
  assert.ok(s.getItems('bonus').length > 0);
  assert.ok(s.getItems('penalty').every(i => i.points < 0));
});

test('自填點數：加分自填正數、扣分自動轉負數、未輸入會拒絕', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: 'A' });
  const b = store.addItem({ kind: 'bonus', name: '英文課', points: 0, custom: true });
  const p = store.addItem({ kind: 'penalty', name: '其他', points: 5, custom: true });
  assert.equal(store.recordItem(c.id, b.id, '12').points, 12);
  assert.equal(store.recordItem(c.id, p.id, 7).points, -7);
  assert.throws(() => store.recordItem(c.id, b.id, ''), /請輸入點數/);
  assert.equal(store.getTodayNet(c.id), 5);
});

test('額外能量星星：記錄在規則與紀錄上，不影響生活點數', () => {
  const { store } = makeStore();
  const c = store.addChild({ name: 'A' });
  const b = store.addItem({ kind: 'bonus', name: '表達心情', points: 0, stars: 10 });
  const rec = store.recordItem(c.id, b.id);
  assert.equal(rec.stars, 10);
  assert.equal(rec.points, 0);
  assert.equal(store.getTotal(c.id), 0);
});

test('舊資料沒有 custom / stars 欄位時自動補預設值', () => {
  const d = migrate({ children: [{ id: 'c1', name: 'A' }], items: [{ id: 'i', kind: 'bonus', name: 'x', points: 3 }],
    records: [{ id: 'r', childId: 'c1', type: 'bonus', points: 3, date: '2026-11-06', ts: 1 }] });
  assert.equal(d.items[0].custom, false);
  assert.equal(d.items[0].stars, 0);
  assert.equal(d.records[0].stars, 0);
});

test('匯入規則：保留現有資料、孩子依名稱對應、相同規則不重複、新孩子自動新增', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: '小安', startPoints: 50 });
  const p = store.addItem({ kind: 'bonus', name: '主動幫忙', points: 5 });
  store.recordItem(a.id, p.id);
  const file = JSON.stringify({
    children: [{ id: 'x1', name: '小安' }, { id: 'x2', name: '小樂' }],
    items: [
      { id: 'i1', kind: 'bonus', name: '主動幫忙', points: 5, childIds: 'all' },          // 重複
      { id: 'i2', kind: 'task', name: '說好話', points: 10, childIds: ['x1'], frequency: { type: 'daily' } },
      { id: 'i3', kind: 'task', name: '說好話', points: 5, childIds: ['x2'], frequency: { type: 'daily' } }
    ],
    rewards: [{ id: 'r1', name: '看卡通', cost: 30 }],
    records: [{ id: 'z', childId: 'x1', type: 'bonus', points: 999, date: '2026-11-06', ts: 1 }]
  });
  const r = store.mergeRules(file);
  assert.deepEqual(r, { childrenAdded: ['小樂'], itemsAdded: 2, itemsUpdated: 0, itemsUnchanged: 1, itemsSkipped: 0,
    rewardsAdded: 1, rewardsUpdated: 0, rewardsUnchanged: 0 });
  assert.equal(store.getTotal(a.id), 55, '原本的紀錄保留，檔案紀錄不匯入');
  const bo = store.getChildren().find(c => c.name === '小樂');
  assert.deepEqual(store.getTodayTasks(a.id).map(t => t.task.points), [10]);
  assert.deepEqual(store.getTodayTasks(bo.id).map(t => t.task.points), [5]);
  // 再匯入一次全部略過
  const again = store.mergeRules(file);
  assert.equal(again.itemsAdded, 0);
  assert.equal(again.itemsUnchanged, 3);
  assert.equal(again.rewardsUnchanged, 1);
  assert.throws(() => store.mergeRules('{"children":[]}'), /沒有規則/);
});

// ---------- CSV 規則表 ----------
const { csvToRules, parseCSV, parseFrequency, rulesToCSV } = require('../js/rules-csv.js');
const fsT = require('node:fs');
const pathT = require('node:path');

test('CSV 解析：引號、逗號、換行、BOM', () => {
  const rows = parseCSV('﻿a,b\r\n"x,1","he said ""hi"""\n"多\n行",3\n\n');
  assert.deepEqual(rows, [['a', 'b'], ['x,1', 'he said "hi"'], ['多\n行', '3']]);
});

test('頻率文字對應', () => {
  assert.deepEqual(parseFrequency('每天（上學日）'), { type: 'weekdays' });
  assert.deepEqual(parseFrequency('每天'), { type: 'daily' });
  assert.deepEqual(parseFrequency('每次／每天'), { type: 'daily' });
  assert.deepEqual(parseFrequency('每週'), { type: 'weeklyN', n: 1 });
  assert.deepEqual(parseFrequency('每週3次'), { type: 'weeklyN', n: 3 });
  assert.deepEqual(parseFrequency('每週三次'), { type: 'weeklyN', n: 3 });
  assert.deepEqual(parseFrequency('每週一三五'), { type: 'days', days: [1, 3, 5] });
  assert.deepEqual(parseFrequency('達成一次'), { type: 'once' });
  assert.equal(parseFrequency('每餐'), null);
  assert.equal(parseFrequency('每次（30分鐘）'), null);
  assert.equal(parseFrequency('每頁'), null);
});

test('CSV 轉規則：類型、對象、自填、星星、另扣錢、競賽冠軍、警告', () => {
  const text = fsT.readFileSync(pathT.join(__dirname, 'fixtures/sample-rules.csv'), 'utf8');
  const { data, warnings } = csvToRules(text);
  const by = (sid) => data.items.find(i => i.sourceId === sid);
  assert.equal(by('R001').kind, 'bonus');
  assert.equal(by('R001').childIds, 'all');
  assert.deepEqual(by('R009').frequency, { type: 'weekdays' });
  assert.equal(by('R016').kind, 'bonus');
  assert.deepEqual(by('R029').frequency, { type: 'daily' });
  assert.deepEqual(by('R032').frequency, { type: 'daily' });
  assert.equal(by('R033').stars, 5);
  assert.equal(by('R038').points, 0);
  assert.equal(by('R038').stars, 10);
  assert.deepEqual(by('R044').frequency, { type: 'once' });
  assert.equal(by('R047').custom, true);
  assert.deepEqual(by('R053').frequency, { type: 'weeklyN', n: 1 });
  assert.equal(by('R055').points, -20);
  assert.equal(by('R061').name, '破壞家裡物品（另扣錢）');
  assert.equal(by('R067').kind, 'bonus', '競賽冠軍是加分按鈕');
  assert.equal(by('R090').name, '練習3次,每次10分鐘');
  assert.equal(by('R090').childIds.length, 2);
  assert.deepEqual(by('R091').frequency, { type: 'days', days: [1, 3, 5] });
  assert.deepEqual(data.children.map(c => c.name), ['小美', '小明']);
  assert.equal(data.items.length, 16, '空名稱與錯誤類型的列略過');
  assert.ok(warnings.some(w => w.includes('第 19 列') && w.includes('奇怪類型')));
});

test('CSV 匯入後再修改：依規則ID更新分數、改名、改適用孩子，紀錄保留', () => {
  const { store } = makeStore();
  const ming = store.addChild({ name: '小明' });
  store.addChild({ name: '小美' });
  const text = fsT.readFileSync(pathT.join(__dirname, 'fixtures/sample-rules.csv'), 'utf8');
  const r1 = store.mergeRules(csvToRules(text).data);
  assert.equal(r1.itemsAdded, 16);
  assert.deepEqual(r1.childrenAdded, []);
  const helpMing = store.getItemsFor(ming.id, 'bonus').filter(i => i.name === '主動幫忙');
  assert.equal(helpMing.length, 1, '每個孩子只看到自己的主動幫忙');
  store.recordItem(ming.id, helpMing[0].id);

  const edited = text
    .replace('R001,加分,用餐,兩位孩子,30分鐘內吃完,3', 'R001,加分,用餐,兩位孩子,20分鐘內吃完,4')
    .replace('R055,扣分,改正,兩位孩子,大吼大叫,-20', 'R055,扣分,改正,小明,大吼大叫,-15');
  const r2 = store.mergeRules(csvToRules(edited).data);
  assert.equal(r2.itemsAdded, 0);
  assert.equal(r2.itemsUpdated, 2);
  assert.equal(r2.itemsUnchanged, 14);
  const eat = store.getItems('bonus').find(i => i.sourceId === 'R001');
  assert.equal(eat.name, '20分鐘內吃完');
  assert.equal(eat.points, 4);
  const yell = store.getItems('penalty').find(i => i.sourceId === 'R055');
  assert.equal(yell.points, -15);
  assert.deepEqual(yell.childIds, [ming.id]);
  assert.equal(store.getTotal(ming.id), 5, '紀錄保留');
});

test('先用 JSON 匯入合併規則（無規則ID），之後改用 CSV 匯入不會重複', () => {
  const { store } = makeStore();
  const ming = store.addChild({ name: '小明' });
  const mei = store.addChild({ name: '小美' });
  store.addItem({ kind: 'bonus', name: '主動幫忙', points: 5, stars: 5, childIds: 'all' });
  const text = fsT.readFileSync(pathT.join(__dirname, 'fixtures/sample-rules.csv'), 'utf8');
  store.mergeRules(csvToRules(text).data);
  const help = (cid) => store.getItemsFor(cid, 'bonus').filter(i => i.name === '主動幫忙');
  assert.equal(help(ming.id).length, 1);
  assert.equal(help(mei.id).length, 1);
  assert.equal(store.getItems('bonus').filter(i => i.name === '主動幫忙').length, 2);
});

test('使用者實際規則表可完整轉換（若有提供）', { skip: !process.env.FAMILY_CSV }, () => {
  const { data, warnings } = csvToRules(fsT.readFileSync(process.env.FAMILY_CSV, 'utf8'));
  console.log('  items:', data.items.length, 'warnings:', warnings);
  assert.equal(data.items.length, 48);
});

test('CSV 只指定部分孩子的同名規則，不會把原本給全部孩子的規則搶走', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: '小安' });
  const b = store.addChild({ name: '小樂' });
  store.addItem({ kind: 'bonus', name: '主動幫忙', points: 5, childIds: 'all' });
  const csv = '規則ID,規則類型,適用對象,任務或行為,點數變動,計算頻率\nR1,加分,小美,主動幫忙,8,每次\n';
  const r = store.mergeRules(csvToRules(csv).data);
  assert.equal(r.itemsAdded, 1);
  const mei = store.getChildren().find(c => c.name === '小美');
  for (const c of [a, b]) {
    const it = store.getItemsFor(c.id, 'bonus').filter(i => i.name === '主動幫忙');
    assert.equal(it.length, 1); assert.equal(it[0].points, 5);
  }
  const m = store.getItemsFor(mei.id, 'bonus').filter(i => i.name === '主動幫忙');
  assert.equal(m.length, 1); assert.equal(m[0].points, 8);
});

// ---------- 更正紀錄 ----------
test('修改紀錄：點數（扣分自動負數）、日期、孩子；總點數與今日得分同步', () => {
  const { store } = makeStore('2026-11-06T10:00:00');
  const a = store.addChild({ name: 'A' });
  const b = store.addChild({ name: 'B' });
  const p = store.addItem({ kind: 'penalty', name: '大叫', points: 10 });
  const r = store.recordItem(a.id, p.id);
  store.updateRecord(r.id, { points: 5 });
  assert.equal(store.getRecord(r.id).points, -5);
  assert.equal(store.getTodayNet(a.id), -5);
  store.updateRecord(r.id, { date: '2026-11-05' });
  assert.equal(store.getTodayNet(a.id), 0);
  assert.equal(store.getNetForDate(a.id, '2026-11-05'), -5);
  assert.equal(store.getTotal(a.id), -5);
  store.updateRecord(r.id, { childId: b.id });
  assert.equal(store.getTotal(a.id), 0);
  assert.equal(store.getTotal(b.id), -5);
  assert.throws(() => store.updateRecord(r.id, { date: '2026-11-07' }), /未來/);
  assert.throws(() => store.updateRecord(r.id, { date: '2026-02-30' }), /日期格式/);
});

test('修改日期後「撤銷上一筆」仍依時間順序', () => {
  const { store, setDate } = makeStore('2026-11-06T09:00:00');
  const a = store.addChild({ name: 'A' });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 1 });
  const first = store.recordItem(a.id, p.id);
  setDate('2026-11-06T10:00:00');
  const second = store.recordItem(a.id, p.id);
  store.updateRecord(second.id, { date: '2026-11-01' });
  assert.equal(store.getLastRecord(a.id).id, first.id);
});

test('刪除任一筆紀錄', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A', startPoints: 10 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 3 });
  const r1 = store.recordItem(a.id, p.id);
  store.recordItem(a.id, p.id);
  store.deleteRecord(r1.id);
  assert.equal(store.getTotal(a.id), 13);
  assert.equal(store.getRecords(a.id).length, 1);
});

test('補登過去日期：加分、任務（不可同日重複）、自填需輸入點數', () => {
  const { store } = makeStore('2026-11-06T10:00:00');
  const a = store.addChild({ name: 'A' });
  const b = store.addItem({ kind: 'bonus', name: '幫忙', points: 5 });
  const t = store.addItem({ kind: 'task', name: '刷牙', points: 3 });
  const c = store.addItem({ kind: 'penalty', name: '其他', points: 0, custom: true });
  store.addRecordOn(a.id, b.id, '2026-11-04');
  store.addRecordOn(a.id, b.id, '2026-11-04', 8);
  store.addRecordOn(a.id, t.id, '2026-11-04');
  assert.throws(() => store.addRecordOn(a.id, t.id, '2026-11-04'), /已經完成/);
  assert.throws(() => store.addRecordOn(a.id, c.id, '2026-11-04'), /請輸入點數/);
  assert.equal(store.addRecordOn(a.id, c.id, '2026-11-04', 4).points, -4);
  assert.equal(store.getNetForDate(a.id, '2026-11-04'), 5 + 8 + 3 - 4);
  assert.equal(store.getTodayNet(a.id), 0);
  assert.equal(store.getTaskStatus(a.id, t).doneToday, false, '補登昨天不影響今天任務');
  assert.throws(() => store.addRecordOn(a.id, b.id, '2026-11-10'), /未來/);
  // 補登不會變成「上一筆」
  const today = store.recordItem(a.id, b.id);
  store.addRecordOn(a.id, b.id, '2026-11-01');
  assert.equal(store.getLastRecord(a.id).id, today.id);
});

// ---------- 總覽統計 ----------
const R = require('../js/report.js');

test('期間範圍：日、週（週一開始）、月', () => {
  assert.deepEqual([R.periodRange('day', '2026-11-06').start, R.periodRange('day', '2026-11-06').end], ['2026-11-06', '2026-11-06']);
  const w = R.periodRange('week', '2026-11-06');
  assert.deepEqual([w.start, w.end, w.prev, w.next], ['2026-11-02', '2026-11-08', '2026-10-26', '2026-11-09']);
  const m = R.periodRange('month', '2026-02-15');
  assert.deepEqual([m.start, m.end, m.prev, m.next], ['2026-02-01', '2026-02-28', '2026-01-01', '2026-03-01']);
});

test('期間合計與規則排行', () => {
  const { store } = makeStore('2026-11-06T10:00:00');
  const a = store.addChild({ name: 'A', startPoints: 100 });
  const b = store.addItem({ kind: 'bonus', name: '幫忙', points: 5, stars: 2 });
  const p = store.addItem({ kind: 'penalty', name: '大叫', points: 10 });
  const t = store.addItem({ kind: 'task', name: '刷牙', points: 3 });
  const rw = store.addReward({ name: '卡通', cost: 30 });
  store.addRecordOn(a.id, b.id, '2026-11-02');
  store.addRecordOn(a.id, b.id, '2026-11-03');
  store.addRecordOn(a.id, p.id, '2026-11-03');
  store.addRecordOn(a.id, t.id, '2026-11-04');
  store.addRecordOn(a.id, b.id, '2026-10-30'); // 上週
  store.redeemReward(a.id, rw.id);
  const s = R.summarize(store, a.id, '2026-11-02', '2026-11-08');
  assert.deepEqual([s.bonus, s.penalty, s.task, s.net, s.reward, s.stars, s.days], [13, -10, 3, 3, 30, 4, 3], '每日任務併入加分');
  const top = R.ranking(store, a.id, '2026-11-02', '2026-11-08', 'bonus');
  assert.deepEqual(top, [{ name: '幫忙', count: 2, points: 10 }, { name: '刷牙', count: 1, points: 3 }]);
});

test('任務完成率：每日、平日、每週 N 次，只算到今天且不算任務建立前', () => {
  const { store, setDate } = makeStore('2026-11-01T08:00:00'); // 週日建立
  const a = store.addChild({ name: 'A' });
  const daily = store.addItem({ kind: 'task', name: '刷牙', points: 1 });
  const wk = store.addItem({ kind: 'task', name: '上學', points: 1, frequency: { type: 'weekdays' } });
  const n = store.addItem({ kind: 'task', name: '運動', points: 1, frequency: { type: 'weeklyN', n: 3 } });
  setDate('2026-11-05T20:00:00'); // 週四
  store.addRecordOn(a.id, daily.id, '2026-11-02');
  store.addRecordOn(a.id, daily.id, '2026-11-03');
  store.addRecordOn(a.id, wk.id, '2026-11-02');
  store.addRecordOn(a.id, n.id, '2026-11-04');
  const rows = R.taskCompletion(store, a.id, '2026-11-02', '2026-11-08');
  const by = Object.fromEntries(rows.map(r => [r.task.name, r]));
  assert.equal(by['刷牙'].label, '2/4 天');   // 一～四
  assert.equal(by['上學'].label, '1/4 天');
  assert.equal(by['運動'].label, '1/3 次');
  const month = R.taskCompletion(store, a.id, '2026-11-01', '2026-11-30');
  assert.equal(month.find(r => r.task.name === '刷牙').target, 5, '11/1～11/5');
});

test('加分與每日任務可互相切換；扣分不能改成加分；紀錄保留', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A' });
  const b = store.addItem({ kind: 'bonus', name: '刷牙', points: 5, custom: true });
  store.updateItem(b.id, { kind: 'task', frequency: { type: 'weekdays' } });
  assert.equal(store.getItem(b.id).kind, 'task');
  assert.equal(store.getItem(b.id).custom, false, '每日任務不可自填');
  store.completeTask(a.id, b.id);
  store.updateItem(b.id, { kind: 'bonus' });
  assert.equal(store.getItem(b.id).kind, 'bonus');
  assert.equal(store.getTotal(a.id), 5);
  const p = store.addItem({ kind: 'penalty', name: 'x', points: 3 });
  assert.throws(() => store.updateItem(p.id, { kind: 'bonus' }), /扣分/);
});

// ---------- 頭銜、等級、每週目標、本週挑戰 ----------
test('孩子頭銜、代表圖示、每週目標；舊資料自動補預設值', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A', title: ' 小小店長 ', badge: '🏪', weeklyGoal: 500 });
  assert.equal(a.title, '小小店長');
  store.updateChild(a.id, { weeklyGoal: -3 });
  assert.equal(store.getChild(a.id).weeklyGoal, 0);
  const d = migrate({ children: [{ id: 'c', name: 'B' }] });
  assert.deepEqual([d.children[0].title, d.children[0].badge, d.children[0].weeklyGoal], ['', '', 0]);
  assert.deepEqual(d.challenges, []);
});

test('等級：起始點數＋累計得分，每 1000 分升 1 級；扣分抵銷、兌換不影響', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A', startPoints: 2500 });
  assert.deepEqual([store.getLevel(a.id).level, store.getLevel(a.id).earned], [3, 2500], '起始點數計入等級');
  const b = store.addItem({ kind: 'bonus', name: 'b', points: 500 });
  const p = store.addItem({ kind: 'penalty', name: 'p', points: 200 });
  store.recordItem(a.id, b.id);
  let lv = store.getLevel(a.id);
  assert.deepEqual([lv.level, lv.earned, lv.current, lv.next], [4, 3000, 3000, 4000], '剛好 3000 升 Lv.4');
  store.recordItem(a.id, p.id);
  assert.deepEqual([store.getLevel(a.id).level, store.getLevel(a.id).earned], [3, 2800], '扣分抵銷');
  const r = store.addReward({ name: '冰淇淋', cost: 2000 });
  store.redeemReward(a.id, r.id);
  assert.equal(store.getLevel(a.id).earned, 2800, '兌換獎勵不影響等級');
  const c = store.addChild({ name: 'C' });
  lv = store.getLevel(c.id);
  assert.deepEqual([lv.level, lv.current, lv.next], [1, 0, 1000], '新孩子 Lv.1，1000 分升 Lv.2');
  const big = store.addItem({ kind: 'bonus', name: 'big', points: 999 });
  store.recordItem(c.id, big.id);
  assert.equal(store.getLevel(c.id).level, 1, '999 分仍是 Lv.1');
  const pen = store.addItem({ kind: 'penalty', name: 'pen', points: 5000 });
  store.recordItem(c.id, pen.id);
  assert.deepEqual([store.getLevel(c.id).level, store.getLevel(c.id).earned], [1, 0], '總分不會低於 0');
});

test('每週淨得分：週一開始，不含上週', () => {
  const { store, setDate } = makeStore('2026-11-01T10:00:00'); // 週日
  const a = store.addChild({ name: 'A' });
  const b = store.addItem({ kind: 'bonus', name: 'b', points: 10 });
  store.recordItem(a.id, b.id);
  setDate('2026-11-03T10:00:00');
  store.recordItem(a.id, b.id);
  store.recordItem(a.id, b.id);
  assert.equal(store.getWeekNet(a.id), 20);
});

test('本週挑戰：規則次數、每日任務以天數計、淨得分；達成才能領、一週一次、撤銷可重領', () => {
  const { store, setDate } = makeStore('2026-11-02T10:00:00'); // 週一
  const a = store.addChild({ name: 'A' });
  const b = store.addChild({ name: 'B' });
  const help = store.addItem({ kind: 'bonus', name: '幫忙', points: 5 });
  const brush = store.addItem({ kind: 'task', name: '刷牙', points: 2 });
  const pen = store.addItem({ kind: 'penalty', name: 'x', points: 5 });
  assert.throws(() => store.addChallenge({ name: 'bad', metric: 'item', itemId: pen.id, target: 1 }), /加分/);
  const c1 = store.addChallenge({ name: '幫忙 2 次', metric: 'item', itemId: help.id, target: 2, rewardPoints: 20, rewardStars: 3 });
  const c2 = store.addChallenge({ name: '刷牙 2 天', metric: 'item', itemId: brush.id, target: 2, rewardPoints: 10, childIds: [a.id] });
  const c3 = store.addChallenge({ name: '淨得分 12', metric: 'net', target: 12, rewardPoints: 50 });
  assert.equal(store.getChallengesFor(b.id).length, 2);

  store.recordItem(a.id, help.id);
  assert.throws(() => store.claimChallenge(a.id, c1.id), /還沒達成/);
  store.recordItem(a.id, help.id);
  assert.equal(store.getChallengeStatus(b.id, c1).progress, 0, '孩子各自計算');
  const rec = store.claimChallenge(a.id, c1.id);
  assert.deepEqual([rec.points, rec.stars, rec.type], [20, 3, 'bonus']);
  assert.throws(() => store.claimChallenge(a.id, c1.id), /已經領取/);
  // 淨得分挑戰不含自己的獎勵，但含其他挑戰獎勵：5+5+20 = 30 ≥ 12
  assert.equal(store.getChallengeStatus(a.id, c3).progress, 30);
  store.undoLast(a.id);
  assert.equal(store.getChallengeStatus(a.id, c1).claimed, false, '撤銷後可重領');

  store.completeTask(a.id, brush.id);
  setDate('2026-11-03T10:00:00');
  store.completeTask(a.id, brush.id);
  assert.equal(store.getChallengeStatus(a.id, c2).progress, 2);
  setDate('2026-11-09T10:00:00'); // 下週一
  assert.equal(store.getChallengeStatus(a.id, c2).progress, 0, '每週重新計算');
  store.deleteItem(help.id);
  assert.equal(store.getChallenge(c1.id).itemId, null);
});

test('預設資料含範例挑戰，備份還原包含挑戰', () => {
  const s = new Store({ storage: memoryStorage() });
  assert.equal(s.getChallenges().length, 2);
  const other = new Store({ storage: memoryStorage(), seed: false });
  other.importJSON(s.exportJSON());
  assert.equal(other.getChallenges().length, 2);
});

// ---------- Phase 2：冒險解鎖與能量星星 ----------
const { starsForNet } = require('../js/store.js');

test('能量星星換算：ceil(淨得分 / 5)', () => {
  assert.deepEqual([1, 5, 6, 10, 35, 50, 100].map(starsForNet), [1, 1, 2, 2, 7, 10, 20]);
  assert.equal(starsForNet(0), 0);
  assert.equal(starsForNet(-7), 0);
});

function p2Store() {
  const ctx = makeStore('2026-11-06T10:00:00');
  const a = ctx.store.addChild({ name: 'A' });
  const b20 = ctx.store.addItem({ kind: 'bonus', name: '+20', points: 20 });
  const b50 = ctx.store.addItem({ kind: 'bonus', name: '+50', points: 50 });
  const m20 = ctx.store.addItem({ kind: 'penalty', name: '-20', points: 20 });
  const m15 = ctx.store.addItem({ kind: 'penalty', name: '-15', points: 15 });
  return Object.assign(ctx, { a, b20, b50, m20, m15 });
}

test('Phase 2 案例 A：今日 +20 → 解鎖、取得 4 星', () => {
  const { store, a, b20 } = p2Store();
  store.recordItem(a.id, b20.id);
  const st = store.getAdventureStatus(a.id);
  assert.equal(st.unlocked, true);
  assert.equal(st.previewStars, 4);
  assert.equal(store.settleToday(a.id).stars, 4);
  assert.equal(store.getStarBalance(a.id), 4);
});

test('Phase 2 案例 B：+20、-20 淨得分 0 → 不解鎖、不得星', () => {
  const { store, a, b20, m20 } = p2Store();
  store.recordItem(a.id, b20.id);
  store.recordItem(a.id, m20.id);
  const st = store.getAdventureStatus(a.id);
  assert.equal(st.unlocked, false);
  assert.equal(st.previewStars, 0);
  assert.throws(() => store.settleToday(a.id), /尚未解鎖/);
  assert.equal(store.getStarBalance(a.id), 0);
});

test('Phase 2 案例 C：+50、-15 淨得分 35 → 7 星', () => {
  const { store, a, b50, m15 } = p2Store();
  store.recordItem(a.id, b50.id);
  store.recordItem(a.id, m15.id);
  assert.equal(store.settleToday(a.id).stars, 7);
});

test('Phase 2 案例 D：取得 7 星後重新載入、重複進入，不得再次增加', () => {
  const storage = memoryStorage();
  const now = () => new Date('2026-11-06T10:00:00');
  const s1 = new Store({ storage, seed: false, now });
  const a = s1.addChild({ name: 'A' });
  const b = s1.addItem({ kind: 'bonus', name: 'b', points: 50 });
  const m = s1.addItem({ kind: 'penalty', name: 'm', points: 15 });
  s1.recordItem(a.id, b.id);
  s1.recordItem(a.id, m.id);
  s1.settleToday(a.id);
  const s2 = new Store({ storage, seed: false, now }); // 重新整理／重新開啟
  assert.equal(s2.settleToday(a.id).stars, 7);
  s2.settleToday(a.id);
  assert.equal(s2.getStarBalance(a.id), 7);
  assert.equal(s2.data.adventure.settlements.length, 1);
  // 結算後再加分，今天不會再發星
  s2.recordItem(a.id, b.id);
  assert.equal(s2.settleToday(a.id).stars, 7);
  assert.equal(s2.getStarBalance(a.id), 7);
  // 匯入含重複結算的資料也只保留一筆
  const raw = JSON.parse(s2.exportJSON());
  raw.adventure.settlements.push(Object.assign({}, raw.adventure.settlements[0], { id: 'dup' }));
  s2.importJSON(JSON.stringify(raw));
  assert.equal(s2.getStarBalance(a.id), 7);
});

test('Phase 2：每個孩子獨立；結算後淨得分變 0 仍維持今日解鎖；隔天重新判斷；過去未結算不補', () => {
  const { store, setDate, a, b20, m20 } = p2Store();
  const c = store.addChild({ name: 'C' });
  store.recordItem(a.id, b20.id);
  store.settleToday(a.id);
  assert.equal(store.getAdventureStatus(c.id).unlocked, false, '孩子各自判斷');
  assert.equal(store.getStarBalance(c.id), 0);
  store.recordItem(a.id, m20.id);
  assert.equal(store.getAdventureStatus(a.id).unlocked, true, '今天已結算維持解鎖');
  store.recordItem(c.id, b20.id); // C 今天沒結算
  setDate('2026-11-07T09:00:00');
  assert.equal(store.getAdventureStatus(a.id).unlocked, false, '隔天重新判斷');
  assert.equal(store.getAdventureStatus(c.id).previewStars, 0, '昨天沒結算就沒了');
  store.addRecordOn(c.id, b20.id, '2026-11-06'); // 補登昨天也不會給星
  assert.equal(store.getAdventureStatus(c.id).previewStars, 0);
  assert.equal(store.getStarBalance(a.id), 4);
});

test('額外星星（2026-11-09 起記錄當下就入帳）：規則附帶的星星馬上進餘額、結算不重複發；舊存檔還沒發的照舊結算時發', () => {
  const { store, setDate, a, b20 } = p2Store();
  const help = store.addItem({ kind: 'bonus', name: '幫忙', points: 5, stars: 5 });
  const feel = store.addItem({ kind: 'bonus', name: '表達心情', points: 0, stars: 10 });
  store.recordItem(a.id, help.id);       // +5 點、⭐5（馬上入帳）
  assert.equal(store.getStarBalance(a.id), 5, '記錄當下就入帳');
  const st = store.getAdventureStatus(a.id);
  assert.deepEqual([st.previewBase, st.previewBonus, st.previewStars], [1, 0, 1], '結算不會再發一次');
  const x = store.settleToday(a.id);
  assert.deepEqual([x.baseStars, x.bonusStars, x.stars], [1, 0, 1]);
  store.recordItem(a.id, feel.id);       // 結算後才記：⭐10 也馬上入帳
  assert.equal(store.getStarBalance(a.id), 16);
  // 舊存檔：還沒發的額外星星（沒有 starsPaid）照舊在結算時發
  store.data.records.push({ id: 'old', childId: a.id, type: 'bonus', refId: help.id, name: '舊的幫忙', points: 0, stars: 3, date: '2026-11-06', ts: 1 });
  setDate('2026-11-07T09:00:00');
  store.recordItem(a.id, b20.id);
  const y = store.settleToday(a.id);
  assert.deepEqual([y.baseStars, y.bonusStars], [4, 3]);
  assert.equal(store.getStarBalance(a.id), 23);
  assert.equal(store.getTotal(a.id), 25, '星星不影響生活點數');
});

// ---------- Phase 3：最小可玩金島 ----------
const G = require('../js/game.js');
const WOOD_AT_LOAD = !!G.BOARDS.wood;   // 2026-11-13 木島已開放
delete G.BOARDS.wood;                    // 下面的舊測試都以「只有金島」為前提；需要木島的測試自己 registerBoard，用完再刪

/** 可控制骰子結果的 Store：rolls 依序給 random() 的值 */
function p3Store(randoms, dateStr = '2026-11-06T10:00:00') {
  const ctx = makeStore(dateStr);
  const seq = randoms ? randoms.slice() : [];
  ctx.store.random = () => (seq.length ? seq.shift() : 0);
  const a = ctx.store.addChild({ name: 'A' });
  const big = ctx.store.addItem({ kind: 'bonus', name: '大', points: 100 });
  ctx.store.recordItem(a.id, big.id);   // 淨得分 100 → 20 星
  ctx.store.settleToday(a.id);
  return Object.assign(ctx, { a, big, push: (...v) => seq.push(...v) });
}
/** 讓 rint(1,6) 回傳 n 的 random 值 */
const face = (n, sides = 6) => (n - 1 + 0.5) / sides;

const END = G.BOARDS.gold.tiles.length - 1;   // 目前開放的最後一格（第四區開放後＝100，全島終點）
/** 模擬只開放到第三區的地圖（第 80 格為區域邊界），測試區域邊界規則 */
const B3 = G.buildGold(3);
test('金島資料：全島 100 格開放（第一～四區）、起點與全島終點、穩定 ID', () => {
  const b = G.BOARDS.gold;
  assert.equal(G.OPEN_REGIONS, 4);
  assert.equal(END, 100);
  assert.equal(b.tiles.length, 101, '0 = 起點，1～100');
  assert.equal(b.tiles[0].type, 'start');
  assert.deepEqual([30, 55, 80].map(n => b.tiles[n].type), ['normal', 'normal', 'normal'], '前面區域的邊界可以通過');
  assert.equal(b.tiles[100].type, 'end', '第 100 格是全島終點');
  assert.equal(b.tiles.filter(t => t.type === 'boundary').length, 0, '全島開放後沒有區域邊界');
  assert.equal(b.tiles.filter(t => t.type === 'end').length, 1);
  assert.ok(['chest', 'chance', 'minigame', 'fate', 'normal'].every(t => b.tiles.some(x => x.type === t)));
  const keys = new Set(b.tiles.map(t => t.id));
  assert.equal(keys.size, 101, '格子 ID 唯一');
  // 模擬只開放到第三區：第 80 格是區域邊界
  assert.deepEqual([B3.tiles.length, B3.tiles[80].type], [81, 'boundary']);
});

test('Phase 3 案例 A：購買 6 面骰扣 5 星、進背包', () => {
  const { store, a } = p3Store();
  assert.equal(store.getStarBalance(a.id), 20);
  store.buyItem(a.id, 'd6');
  assert.equal(store.getStarBalance(a.id), 15);
  assert.equal(store.getPlayer(a.id).bag.d6, 1);
  store.buyItem(a.id, 'd12');
  store.buyItem(a.id, 'skates');
  assert.equal(store.getStarBalance(a.id), 1);
  assert.throws(() => store.buyItem(a.id, 'd6'), /不夠/);
  assert.equal(store.getTotal(a.id), 100, '生活點數不受影響');
});

test('Phase 3 案例 B：擲出 4 逐格移動 1→2→3→4', () => {
  const { store, a, push } = p3Store();
  store.buyItem(a.id, 'd6');
  push(face(4));
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.value, 4);
  assert.deepEqual(r.path, [1, 2, 3, 4]);
  assert.equal(store.getPlayer(a.id).pos >= 4, true);
});

test('Phase 3 案例 C：每天最多 3 次骰子（6 面、12 面都算），溜冰鞋不算', () => {
  const { store, a } = p3Store();
  store.random = () => 0; // 都擲 1，停在一般格或事件格皆可
  store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd6');
  store.getPlayer(a.id).bag.d12 = 2;
  store.rollDice(a.id, 'd6');
  store.rollDice(a.id, 'd12');
  store.rollDice(a.id, 'd6');
  assert.equal(store.getRollsToday(a.id), 3);
  assert.throws(() => store.rollDice(a.id, 'd6'), /今天已經擲了 3 次/);
  assert.throws(() => store.rollDice(a.id, 'd12'), /今天已經擲了 3 次/);
  store.getPlayer(a.id).bag.skates = 1;
  assert.doesNotThrow(() => store.useSkates(a.id), '溜冰鞋不受擲骰上限限制');
});

test('Phase 3 案例 D：剩餘骰子隔天仍存在；隔天擲骰次數重新計算；未出發不能玩', () => {
  const storage = memoryStorage();
  let t = new Date('2026-11-06T10:00:00').getTime();
  const s1 = new Store({ storage, seed: false, now: () => new Date(t) });
  s1.random = () => 0;
  const a = s1.addChild({ name: 'A' });
  const b = s1.addItem({ kind: 'bonus', name: 'b', points: 100 });
  s1.recordItem(a.id, b.id); s1.settleToday(a.id);
  for (let i = 0; i < 4; i++) s1.buyItem(a.id, 'd6');
  for (let i = 0; i < 3; i++) s1.rollDice(a.id, 'd6');
  assert.equal(s1.getPlayer(a.id).bag.d6, 1);
  t = new Date('2026-11-07T09:00:00').getTime();
  const s2 = new Store({ storage, seed: false, now: () => new Date(t) }); // 隔天重新開啟
  assert.equal(s2.getPlayer(a.id).bag.d6, 1, '剩餘骰子保留');
  assert.throws(() => s2.rollDice(a.id, 'd6'), /尚未出發/, '當天沒出發不能玩');
  assert.throws(() => s2.buyItem(a.id, 'd6'), /尚未出發/);
  s2.recordItem(a.id, b.id); s2.settleToday(a.id);
  assert.equal(s2.getRollsToday(a.id), 0, '隔天重新計算');
  s2.random = () => 0;
  assert.doesNotThrow(() => s2.rollDice(a.id, 'd6'));
});

test('區域邊界（模擬只開放到第三區）：停在第 80 格，多的步數捨棄；下一次移動從起點開始新的一輪（寶箱格重新放滿）', () => {
  const { store, a, setDate } = p3Store();
  store.getBoard = () => B3;
  const END = 80;
  const p = store.getPlayer(a.id);
  store.setPlayerTile(a.id, END - 3);
  p.bag.d12 = 3; p.looted = ['gold-01-005'];
  store.random = () => 0.99; // 擲 12
  const r = store.rollDice(a.id, 'd12');
  assert.deepEqual(r.path, [END - 2, END - 1, END]);
  assert.equal(r.event.type, 'boundary');
  assert.match(r.event.title, /齒輪工坊/);
  assert.match(r.event.text, /金冠城堡[\s\S]*新的一輪/);
  assert.equal(p.pos, END);
  // 檢查不通過時不會先回到起點
  const d6 = p.bag.d6; p.bag.d6 = 0;
  assert.throws(() => store.rollDice(a.id, 'd6'), /沒有/);
  assert.equal(p.pos, END, '失敗時位置不變');
  p.bag.d6 = d6;
  store.random = () => 2.5 / 12;           // 擲 3
  const r2 = store.rollDice(a.id, 'd12');
  assert.ok(r2.lap);
  assert.deepEqual([r2.from, r2.path, p.pos, p.laps], [0, [1, 2, 3], 3, 1]);
  assert.deepEqual(p.looted, [], '寶箱格重新放滿');
  assert.equal(p.bag.d12, 1);
  assert.equal(store.getRollsToday(a.id), 2);
});

test('寶箱格：星星或道具；機會格：前進 2 格、得 2 星、得 6 面骰', () => {
  const { store, a, push } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.d6 = 10;
  // 寶箱在第 5 格：擲 5，寶箱給星（roll<0.55，再擲 3～8 → 8；2026-11-24 寶箱變大）
  push(face(5), 0.1, 0.99);
  let r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'chest');
  assert.equal(r.event.stars, 8);
  assert.equal(store.getStarBalance(a.id), 28);
  // 機會在第 9 格：擲 4，機會選 1（得 2 星；5 種機會卡，0.3 → 第 2 種）
  push(face(4), 0.3);
  r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'chance');
  assert.equal(r.event.stars, 2);
  // 機會「前進 2 格」：放在第 3 格前一格
  store.setPlayerTile(a.id, 0);
  store.getPlayer(a.id).bag.skates = 1;
  push(0.0, 0.0);           // 溜冰鞋到 3（機會），選 0 → 前進 2 到 5（寶箱，roll 0 → 星 1）
  r = store.useSkates(a.id);
  assert.deepEqual(r.path, [1, 2, 3]);
  assert.deepEqual(r.event.extraPath, [4, 5]);
  assert.equal(r.event.then.type, 'chest');
  assert.equal(store.getPlayer(a.id).pos, 5);
});

test('角色：8 種冒險夥伴可選，每個孩子獨立；匯出入保留遊戲進度', () => {
  const { store, a } = p3Store();
  const b2 = store.addChild({ name: 'B' });
  store.setCharacter(a.id, 'horn');
  store.setCharacter(b2.id, 'flame');
  assert.throws(() => store.setCharacter(a.id, 'dragon'));
  assert.equal(G.CHARACTERS.length, 8, '8 種冒險夥伴');
  assert.deepEqual(G.CHARACTERS.map(c => c.name), ['圓耳獸', '長耳獸', '小角龍獸', '小翼獸', '水滴獸', '葉芽獸', '火苗獸', '石球獸']);
  store.buyItem(a.id, 'd6');
  const other = makeStore().store;
  other.importJSON(store.exportJSON());
  assert.equal(other.getPlayer(a.id).character, 'horn');
  assert.equal(other.getPlayer(b2.id).character, 'flame');
  assert.equal(other.getPlayer(a.id).bag.d6, 1);
  assert.equal(other.getStarBalance(a.id), 15);
});

test('頭像改為 8 種冒險夥伴：舊版表情符號自動轉換、與冒險棋子同步', () => {
  // 舊資料：表情符號頭像；第二位孩子已選過冒險夥伴
  const d = migrate({
    children: [{ id: 'a', name: 'A', avatar: '🐻' }, { id: 'b', name: 'B', avatar: '🐰' }, { id: 'c', name: 'C', avatar: 'flame' }],
    adventure: { players: { b: { pos: 3, character: 'stone', bag: {} } } }
  });
  assert.equal(d.children[0].avatar, 'roundear', '沒選過 → 依順序分配');
  assert.equal(d.children[1].avatar, 'stone', '已選過的冒險夥伴當頭像');
  assert.equal(d.children[2].avatar, 'flame', '已是夥伴代號就保留');
  assert.equal(d.adventure.players.b.character, 'stone');

  const { store } = makeStore();
  const x = store.addChild({ name: 'X' });
  const y = store.addChild({ name: 'Y' });
  assert.notEqual(x.avatar, y.avatar, '新孩子預設不同夥伴');
  store.setCharacter(x.id, 'wing');
  assert.equal(store.getChild(x.id).avatar, 'wing', '換冒險夥伴 → 頭像同步');
  store.updateChild(y.id, { avatar: 'drop' });
  assert.equal(store.getPlayer(y.id).character, 'drop', '換頭像 → 冒險夥伴同步');
  assert.throws(() => store.updateChild(y.id, { avatar: '🐶' }), /冒險夥伴/);
});

// ---------- 金島第一區：JSON 座標、穩定格子 ID、舊存檔遷移 ----------
const REGION01 = require('../js/board-gold.js');
const REGION_JSON = JSON.parse(fsT.readFileSync(pathT.join(__dirname, '../data/gold_region01_tiles.json'), 'utf8'));

test('金島第一區：地圖資料與 JSON 完全一致（30 格、ID 唯一、座標 0～1、事件依規格）', () => {
  assert.equal(REGION_JSON.referenceSize.width, 1080);
  assert.equal(REGION_JSON.referenceSize.height, 1350);
  assert.deepEqual(REGION01.tiles, REGION_JSON.tiles.map(t => ({ id: t.id, order: t.order, x: t.x, y: t.y, eventType: t.eventType })), 'board-gold.js 由 JSON 產生');
  const tiles = G.BOARDS.gold.tiles;
  for (let n = 1; n <= 30; n++) {
    assert.equal(tiles[n].id, REGION_JSON.tiles[n - 1].id);
    assert.equal(tiles[n].x, REGION_JSON.tiles[n - 1].x);
    assert.equal(tiles[n].y, REGION_JSON.tiles[n - 1].y);
  }
  assert.deepEqual([5, 12, 19, 26].map(n => tiles[n].type), ['chest', 'chest', 'chest', 'chest']);
  assert.deepEqual([3, 9, 15, 22, 28].map(n => tiles[n].type), ['chance', 'chance', 'chance', 'chance', 'chance']);
  assert.deepEqual([7, 17, 24].map(n => tiles[n].type), ['minigame', 'minigame', 'minigame']);
  assert.equal(REGION_JSON.tiles[29].eventType, 'region_boundary', '第一區 JSON 第 30 格仍標記區域邊界（第二區開放後程式改為一般格）');
  assert.deepEqual(G.REGIONS.map(r => [r.id, r.from, r.to, r.available]),
    [['gold-01', 1, 30, true], ['gold-02', 31, 55, true], ['gold-03', 56, 80, true], ['gold-04', 81, 100, true]], '全島四區開放');
});

test('金島第一區：位置存成穩定格子 ID；舊存檔整數格號自動遷移；重新開啟恢復', () => {
  const storage = memoryStorage();
  const now = () => new Date('2026-11-07T10:00:00');
  // 舊存檔：只有整數 pos
  storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, children: [{ id: 'k', name: 'K', avatar: 'flame' }],
    adventure: { players: { k: { pos: 7, bag: { d6: 1 } } } } }));
  const s1 = new Store({ storage, seed: false, now });
  assert.equal(s1.getPlayer('k').tileId, 'gold-01-007', '第 7 格 → gold-01-007');
  assert.equal(s1.getPlayer('k').bag.d6, 1, '背包保留');
  s1.setPlayerTile('k', 11); s1.save();
  const raw = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.equal(raw.adventure.players.k.tileId, 'gold-01-011');
  const s2 = new Store({ storage, seed: false, now });
  assert.equal(s2.getPlayer('k').pos, 11, '重新開啟依格子 ID 恢復');
  // 格子 ID 優先於整數（未來即使順序調整也以 ID 為準）
  const raw2 = JSON.parse(storage.getItem(STORAGE_KEY));
  raw2.adventure.players.k.pos = 3;
  storage.setItem(STORAGE_KEY, JSON.stringify(raw2));
  assert.equal(new Store({ storage, seed: false, now }).getPlayer('k').pos, 11);
  // 新玩家在起點（第 1 格前）
  const s3 = makeStore().store; const c = s3.addChild({ name: 'C' });
  assert.equal(s3.getPlayer(c.id).tileId, 'gold-01-start');
  assert.equal(s3.getPlayer(c.id).pos, 0);
});

test('移動途中不重複觸發事件、不重複扣道具：一次擲骰只結算一次', () => {
  const { store, a } = p3Store();
  store.getPlayer(a.id).bag.d6 = 1;
  const seq = [face(5), 0.1, 0.99]; // 擲 5 到寶箱格 → 給星 → 3 星
  store.random = () => (seq.length ? seq.shift() : 0);
  const before = store.getStarBalance(a.id);
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'chest');
  const after = store.getStarBalance(a.id);
  // 重新載入（模擬動畫中斷、重新整理）不會再次觸發
  const again = new Store({ storage: store.storage, seed: false, now: store.now });
  assert.equal(again.getStarBalance(a.id), after);
  assert.equal(again.getPlayer(a.id).bag.d6, 0);
  assert.equal(again.getPlayer(a.id).tileId, 'gold-01-005');
  assert.ok(after > before);
});

// ---------- Phase 4 第 1 步：命運格與特殊任務 ----------
test('Phase 4：命運格在第 11、14、21、27 格', () => {
  const b = G.BOARDS.gold;
  assert.deepEqual(b.tiles.filter(t => t.type === 'fate' && t.n <= 30).map(t => t.n), [11, 14, 21, 27]);
  assert.deepEqual(b.tiles.filter(t => t.type === 'fate' && t.n > 30).map(t => t.n), [41, 44, 51, 66, 69, 76, 87, 93], '第二～四區命運格');
});

test('Phase 4：命運卡抽到特殊任務 → 當天就可完成、含當天 3 天內有效，完成 +20 點，取消勾選或撤銷恢復未完成', () => {
  const { store, a, push, setDate } = p3Store();
  store.buyItem(a.id, 'd6');
  store.setPlayerTile(a.id, 8);
  push(face(3), 0.1);                       // 擲 3 → 第 11 格命運格；0.1 → 指定家務
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'fate');
  assert.equal(r.event.special.kind, 'chore');
  assert.match(r.event.text, /已加到任務頁/);
  let t = store.getSpecialTasks(a.id)[0];
  assert.deepEqual([t.status, t.startDate, t.endDate, t.points], ['active', '2026-11-06', '2026-11-08', 20], '抽到當天就可以完成');
  const total = store.getTotal(a.id), net = store.getTodayNet(a.id);
  const rec = store.completeSpecialTask(t.id);
  assert.deepEqual([rec.type, rec.points, rec.name], ['bonus', 20, '特殊任務：完成指定家務']);
  assert.equal(store.getTotal(a.id), total + 20, '生活點數 +20');
  assert.equal(store.getTodayNet(a.id), net + 20, '計入今日淨得分');
  assert.equal(store.getStarBalance(a.id), 15, '不影響能量星星');
  assert.equal(store.getSpecialTasks(a.id)[0].status, 'done');
  assert.throws(() => store.completeSpecialTask(t.id), /已經完成/);
  store.uncompleteSpecialTask(t.id);
  assert.deepEqual([store.getSpecialTasks(a.id)[0].status, store.getTotal(a.id)], ['active', total], '取消勾選 → 退回點數');
  assert.throws(() => store.uncompleteSpecialTask(t.id), /還沒完成/);
  store.completeSpecialTask(t.id);
  store.undoLast(a.id);
  assert.equal(store.getSpecialTasks(a.id)[0].status, 'active', '撤銷紀錄 → 恢復未完成');
  setDate('2026-11-08T09:00:00');
  assert.equal(store.getSpecialTasks(a.id)[0].status, 'active', '第 3 天仍可完成');
  setDate('2026-11-09T09:00:00');
  assert.equal(store.getSpecialTasks(a.id)[0].status, 'expired', '第 4 天過期');
  assert.throws(() => store.completeSpecialTask(t.id), /過期/);
  assert.equal(store.getTotal(a.id), total, '過期不扣分');
  // 舊資料：開始日是隔天的，也從抽到當天起可以完成
  const d = migrate({ children: [{ id: 'c', name: 'B' }], specialTasks: [{ id: 's', childId: 'c', kind: 'praise', createdDate: '2026-11-09', startDate: '2026-11-10', endDate: '2026-11-12' }] });
  store.data.specialTasks.push(d.specialTasks[0]); d.specialTasks[0].childId = a.id;
  assert.equal(store.getSpecialTasks(a.id).find(x => x.id === 's').status, 'active');
});

test('Phase 4：三種特殊任務、同一種進行中不重複新增、可取消', () => {
  const { store, a } = p3Store();
  assert.equal(store.addSpecialTask(a.id, 'chore').duplicate, false);
  assert.equal(store.addSpecialTask(a.id, 'praise').duplicate, false);
  assert.equal(store.addSpecialTask(a.id, 'helper').duplicate, false);
  const dup = store.addSpecialTask(a.id, 'chore');
  assert.equal(dup.duplicate, true);
  assert.equal(store.getSpecialTasks(a.id).length, 3);
  assert.deepEqual(store.getSpecialTasks(a.id).map(t => t.name), ['完成指定家務', '和所有家人說一句讚美的話和感謝的話', '幫忙大師：幫家人做 3 件事']);
  store.cancelSpecialTask(dup.task.id);
  assert.equal(store.getSpecialTasks(a.id).find(t => t.kind === 'chore').status, 'cancelled');
  assert.equal(store.addSpecialTask(a.id, 'chore').duplicate, false, '取消後可再抽到同一種');
  assert.throws(() => store.addSpecialTask(a.id, 'nope'), /沒有這種/);
});

test('Phase 4：命運卡後退 1～2 格（不觸發落點事件）、路障沒有影響', () => {
  const { store, a, push } = p3Store();
  store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd6');
  store.setPlayerTile(a.id, 11);
  push(face(3), 0.8, 0.9);                   // 擲 3 → 第 14 格；0.8 → 後退；0.9 → 退 2 格
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.card, 'back');
  assert.deepEqual(r.event.backPath, [13, 12]);
  assert.equal(store.getPlayer(a.id).pos, 12, '退到第 12 格（寶箱格）');
  assert.equal(store.getStarBalance(a.id), 10, '落點寶箱不觸發');
  assert.equal(store.getPlayer(a.id).tileId, 'gold-01-012');
  store.setPlayerTile(a.id, 18);
  push(face(3), 0.95, 0);                    // 擲 3 → 第 21 格；0.95 → 路障
  const r2 = store.rollDice(a.id, 'd6');
  assert.equal(r2.event.card, 'roadblock');
  assert.match(r2.event.text, /^路障：/);
  assert.equal(store.getPlayer(a.id).pos, 21);
  assert.equal(store.getSpecialTasks(a.id).length, 0);
});

test('Phase 4：命運卡後退不會退到起點之前；機率 66／19／15', () => {
  const total = G.FATE_CARDS.reduce((s, c) => s + c.weight, 0);
  const w = Object.fromEntries(G.FATE_CARDS.map(c => [c.id, c.weight]));
  assert.equal(total, 100);
  assert.deepEqual([w.chore + w.praise + w.helper, w.back, w.roadblock], [66, 19, 15]);
  const { store, a } = p3Store();
  store.setPlayerTile(a.id, 1);
  store.random = () => 0.8;                  // 後退、退 2 格
  // 暫時把第 1 格當成命運格：從第 1 格退 2 格，只能退到起點
  const tiles = store.getBoard(a.id).tiles; const orig = tiles[1].type; tiles[1].type = 'fate';
  try {
    const ev = store._resolveTile(a.id, 0);
    assert.deepEqual(ev.backPath, [0]);
    assert.equal(store.getPlayer(a.id).tileId, 'gold-01-start');
  } finally { tiles[1].type = orig; }
});

test('Phase 4：特殊任務存檔遷移、刪除孩子一併刪除', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], specialTasks: [
    { id: 's1', childId: 'c', kind: 'praise', startDate: '2026-11-07', endDate: '2026-11-09' },
    { id: 's2', childId: 'x', kind: 'praise', startDate: '2026-11-07', endDate: '2026-11-09' },
    { id: 's3', childId: 'c', kind: 'bad', startDate: '2026-11-07', endDate: '2026-11-09' }] });
  assert.deepEqual(d.specialTasks.map(t => [t.id, t.points, t.cancelled]), [['s1', 20, false]]);
  assert.deepEqual(migrate({ children: [] }).specialTasks, [], '舊存檔沒有此欄位 → 空陣列');
  const { store, a } = p3Store();
  store.addSpecialTask(a.id, 'chore');
  store.deleteChild(a.id);
  assert.equal(store.data.specialTasks.length, 0);
});

// ---------- Phase 4 第 2 步：小遊戲「抓住星星」 ----------
test('Phase 4：停在小遊戲格 → 產生今天的小遊戲；完成後每抓 3 顆得 1 星（無條件進位）、只能領一次', () => {
  const { store, a, push } = p3Store();
  store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd6');
  store.setPlayerTile(a.id, 4);
  push(face(3), 0.9);                       // 擲 3 → 第 7 格小遊戲；0.9 → 這場玩抓住星星（金島各 1/2 機率）
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'minigame');
  assert.ok(r.event.minigame, '可以開始小遊戲');
  assert.equal(store.getPendingMinigame(a.id).tile, 7);
  const bal = store.getStarBalance(a.id);
  const m = store.finishMinigame(a.id, 5);
  assert.deepEqual([m.status, m.caught, m.stars], ['done', 5, 2], '抓到 5 顆 ÷ 3 無條件進位 = 2 星');
  assert.equal(store.getStarBalance(a.id), bal + 2);
  assert.throws(() => store.finishMinigame(a.id, 5), /沒有可以玩/, '只能領一次');
  assert.equal(store.getTotal(a.id), 100, '不影響生活點數');
});

test('Phase 4：小遊戲每天 1 次、獎勵上限 15、隔天可再玩、重新整理後可繼續', () => {
  const { store, a, push, setDate, storage } = p3Store();
  store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd12');
  store.setPlayerTile(a.id, 4);
  push(face(3), 0.9);                       // 0.9 → 這場玩抓住星星
  store.rollDice(a.id, 'd6');
  // 重新載入（模擬重新整理）：未完成的小遊戲仍在
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.ok(s2.getPendingMinigame(a.id), '重新整理後可繼續');
  const bal = store.getStarBalance(a.id);
  const done = store.finishMinigame(a.id, 22);
  assert.deepEqual([done.caught, done.stars], [22, 8], '抓到 22 顆 → 8 星');
  assert.equal(store.getStarBalance(a.id), bal + 8);
  // 同一天再停到小遊戲格：不能再玩
  store.setPlayerTile(a.id, 7);
  push(face(10, 12));                          // 擲 10 → 第 17 格小遊戲
  const r = store.rollDice(a.id, 'd12');
  assert.equal(r.event.type, 'minigame');
  assert.ok(!r.event.minigame && r.event.minigameOverflow, '今天已玩過');
  assert.match(r.event.text, /神祕寶箱/, '今天已玩過 → 轉成神祕寶箱');
  assert.equal(store.getPendingMinigame(a.id), null);
  // 隔天：可以再玩
  setDate('2026-11-07T10:00:00');
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 10 });
  store.recordItem(a.id, it.id); store.settleToday(a.id);
  store.buyItem(a.id, 'd6');
  store.setPlayerTile(a.id, 21);
  push(face(3), 0.9);                       // 第 24 格小遊戲；0.9 → 抓住星星
  assert.ok(store.rollDice(a.id, 'd6').event.minigame, '隔天可以再玩');
  assert.equal(store.finishMinigame(a.id, 0).stars, 0, '抓到 0 顆得 0 星');
});

test('Phase 4：小遊戲存檔遷移（同一孩子同一天只留一筆）、刪除孩子一併刪除', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], adventure: { minigames: [
    { id: 'm1', childId: 'c', date: '2026-11-06', status: 'done', caught: 3, stars: 3 },
    { id: 'm2', childId: 'c', date: '2026-11-06', status: 'pending' },
    { id: 'm3', childId: 'x', date: '2026-11-06', status: 'pending' }] } });
  assert.deepEqual(d.adventure.minigames.map(m => [m.id, m.status, m.stars]), [['m1', 'done', 3]]);
  assert.deepEqual(migrate({ children: [] }).adventure.minigames, []);
  const { store, a } = p3Store();
  store.data.adventure.minigames.push({ id: 'z', childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1 });
  store.deleteChild(a.id);
  assert.equal(store.data.adventure.minigames.length, 0);
});

// ---------- 寶物商店 Phase 2：冒險寶物商店（生活點數） ----------
function tsStore(startPoints = 1000, dateStr = '2026-11-06T10:00:00') {   // 2026-11-06 是週五
  const ctx = makeStore(dateStr);
  const a = ctx.store.addChild({ name: '小安', startPoints });
  const b = ctx.store.addChild({ name: '小樂', startPoints });
  return Object.assign(ctx, { a, b });
}

test('寶物商店：商品與價格（2026-11-25 神奇骰子移到星星商店；2026-12-25 加金島 2、木島 3 個小遊戲道具）', () => {
  assert.deepEqual(G.TREASURES.map(t => [t.id, t.price]),
    [['skates', 10], ['shield', 10], ['luckyMedal', 100], ['wings', 100], ['starCall', 50], ['pineHide', 50], ['railLever', 50], ['gemPouch', 50], ['birdWhistle', 50], ['chorusBaton', 50], ['woodKit', 50], ['door', 200]]);
  assert.ok(!G.TREASURES.some(t => t.id === 'airplane'), '呼叫專機不放商店');
  assert.deepEqual([G.TREASURE_WEEKLY_LIMIT, G.TREASURE_HOLD_LIMIT], [3, 2]);
});

test('寶物商店：扣生活點數、放進背包，不動能量星星與等級，兩位孩子互不影響', () => {
  const { store, a, b } = tsStore(1000);
  const lv = store.getLevel(a.id).level;
  const rec = store.buyTreasure(a.id, 'shield');
  assert.deepEqual([rec.type, rec.points, rec.refId, rec.name], ['reward', -10, 'treasure:shield', '寶物：防護罩']);
  assert.equal(store.getTotal(a.id), 990);
  assert.equal(store.getPlayer(a.id).bag.shield, 1);
  assert.equal(store.getStarBalance(a.id), 0, '不消耗也不增加能量星星');
  assert.equal(store.getLevel(a.id).level, lv, '兌換不影響等級');
  assert.equal(store.getTodayNet(a.id), 0, '不影響今日淨得分');
  assert.equal(store.getPlayer(b.id).bag.shield, 0, '另一位孩子不受影響');
  assert.equal(store.getTotal(b.id), 1000);
});

test('寶物商店：每週最多 3 件、下週重新計算；點數不足不能買', () => {
  const { store, a, setDate } = tsStore(1000);
  store.buyTreasure(a.id, 'skates'); store.buyTreasure(a.id, 'shield'); store.buyTreasure(a.id, 'skates');
  assert.equal(store.getTreasureBoughtThisWeek(a.id), 3);
  assert.deepEqual(store.canBuyTreasure(a.id, 'wings'), { ok: false, reason: '本週已兌換 3 件' });
  assert.throws(() => store.buyTreasure(a.id, 'wings'), /本週已兌換 3 件/);
  assert.equal(store.getTotal(a.id), 970, '被擋下時不扣點');
  setDate('2026-11-09T09:00:00');           // 下週一
  assert.equal(store.getTreasureBoughtThisWeek(a.id), 0);
  assert.ok(store.canBuyTreasure(a.id, 'wings').ok);
  const { store: s2, a: poor } = tsStore(50);
  assert.deepEqual(s2.canBuyTreasure(poor.id, 'luckyMedal'), { ok: false, reason: '還差 50 點' });
  assert.throws(() => s2.buyTreasure(poor.id, 'luckyMedal'), /點數不足/);
  assert.equal(s2.getPlayer(poor.id).bag.luckyMedal, 0);
  assert.equal(s2.getTotal(poor.id), 50);
});

test('寶物商店：同款最多持有 2 件（只限寶物商店；星星商店的溜冰鞋不受限）', () => {
  const { store, a, setDate } = tsStore(1000);
  store.buyTreasure(a.id, 'skates'); store.buyTreasure(a.id, 'skates');
  assert.deepEqual(store.canBuyTreasure(a.id, 'skates'), { ok: false, reason: '已持有 2 件' });
  setDate('2026-11-09T09:00:00');
  assert.throws(() => store.buyTreasure(a.id, 'skates'), /已持有 2 件/, '換週仍受持有上限限制');
  // 星星商店照舊可買
  const it = store.addItem({ kind: 'bonus', name: '大', points: 100 });
  store.recordItem(a.id, it.id); store.settleToday(a.id);
  store.buyItem(a.id, 'skates');
  assert.equal(store.getPlayer(a.id).bag.skates, 3, '星星商店不受持有上限');
});

test('寶物商店：撤銷或刪除購買紀錄一併收回道具；道具用掉則不能撤銷；不能改成其他孩子', () => {
  const { store, a, b } = tsStore(1000);
  store.buyTreasure(a.id, 'wings');
  store.undoLast(a.id);
  assert.deepEqual([store.getTotal(a.id), store.getPlayer(a.id).bag.wings], [1000, 0], '撤銷：退點並收回道具');
  const r = store.buyTreasure(a.id, 'door');
  assert.throws(() => store.updateRecord(r.id, { childId: b.id }), /不能改成其他孩子/);
  store.getPlayer(a.id).bag.door = 0;      // 模擬已用掉
  assert.throws(() => store.undoLast(a.id), /已經用掉了/);
  assert.throws(() => store.deleteRecord(r.id), /已經用掉了/);
  assert.equal(store.getTotal(a.id), 800, '擋下時紀錄仍在（傳送門 200 點）');
  store.getPlayer(a.id).bag.door = 1;
  store.deleteRecord(r.id);
  assert.deepEqual([store.getTotal(a.id), store.getPlayer(a.id).bag.door], [1000, 0], '刪除：退點並收回道具');
  // 一般獎勵兌換的撤銷不受影響
  const rw = store.addReward({ name: '冰淇淋', cost: 30 });
  store.redeemReward(a.id, rw.id);
  store.undoLast(a.id);
  assert.equal(store.getTotal(a.id), 1000);
});

test('寶物商店：舊存檔背包自動補上新道具欄位', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], adventure: { players: { c: { pos: 3, bag: { d6: 2, d12: 1, skates: 1 } } } } });
  const bag = d.adventure.players.c.bag;
  assert.deepEqual([bag.d6, bag.d12, bag.skates, bag.shield, bag.magicDice, bag.luckyMedal, bag.wings, bag.door], [2, 1, 1, 0, 0, 0, 0, 0]);
});

test('AI 短影片：舊存檔補 videosSeen {}，只留合法代號；markVideoSeen 存起來、重新載入還在', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }, { id: 'k', name: 'K' }], adventure: { players: { c: { pos: 3 }, k: { pos: 1, videosSeen: { flight: true, rocket: 0, 'BAD KEY': true, fn_open: 'y' } } } } });
  assert.deepEqual(d.adventure.players.c.videosSeen, {});
  assert.deepEqual(d.adventure.players.k.videosSeen, { flight: true, fn_open: true });
  const { store, storage } = p3Store();
  const a = store.getChildren()[0];
  assert.equal(store.videoSeen(a.id, 'flight'), false);
  store.markVideoSeen(a.id, 'flight');
  assert.equal(store.videoSeen(a.id, 'flight'), true);
  const again = new Store({ storage, seed: false });
  assert.equal(again.videoSeen(a.id, 'flight'), true, '重新載入還在');
  assert.equal(again.videoSeen(a.id, 'rocket'), false);
});

// ---------- 寶物商店 Phase 3：家長密碼、寶箱庫存、神諭祝福 ----------
test('家長密碼：4 位數、只存雜湊、解鎖與上鎖、已有密碼時需解鎖才能更換、忘記密碼可重設', () => {
  const { store, storage } = tsStore();
  assert.equal(store.hasParentPin(), false);
  assert.throws(() => store.setParentPin('12a4'), /4 位數字/);
  store.setParentPin('1234');
  assert.ok(store.isParentUnlocked(), '設定後立即解鎖');
  assert.ok(!JSON.stringify(store.data.parentPin).includes('1234'), '不存密碼原文');
  store.lockParent();
  assert.equal(store.unlockParent('0000'), false);
  assert.throws(() => store.setParentPin('5678'), /需要先輸入家長密碼/, '上鎖時不能改密碼');
  assert.equal(store.unlockParent('1234'), true);
  // 重新載入：密碼保留、預設上鎖
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.ok(s2.hasParentPin() && !s2.isParentUnlocked());
  assert.ok(s2.checkParentPin('1234'));
  s2.allowPinReset();                      // 通過「忘記密碼」驗證題
  s2.setParentPin('9999');
  assert.ok(s2.checkParentPin('9999') && !s2.checkParentPin('1234'));
});

test('神諭祝福：只有解鎖後才能發送（寫入端檢查），數量 1～5', () => {
  const { store, a } = tsStore();
  assert.throws(() => store.sendBlessing(a.id, 'chest', 1), /需要家長密碼/);
  store.setParentPin('1234');
  assert.throws(() => store.sendBlessing(a.id, 'chest', 0), /數量/);
  assert.throws(() => store.sendBlessing(a.id, 'chest', 6), /數量/);
  assert.throws(() => store.sendBlessing(a.id, 'nope', 1), /沒有這種祝福/);
  assert.equal(store.getPlayer(a.id).bag.chest, 0, '失敗時不發獎');
});

test('神諭祝福：5 種獎勵入庫、幸運星直接 +10 星、發送紀錄、不算寶物商店件數、不扣點與星星', () => {
  const { store, a, b } = tsStore(500);
  store.setParentPin('1234');
  store.sendBlessing(a.id, 'chest', 2, '主動收玩具');
  store.sendBlessing(a.id, 'mysteryChest', 1);
  store.sendBlessing(a.id, 'rerollTicket', 1);
  store.sendBlessing(a.id, 'bonusPlay', 1);
  const ls = store.sendBlessing(a.id, 'luckyStar', 2, '好棒！');
  const bag = store.getPlayer(a.id).bag;
  assert.deepEqual([bag.chest, bag.giftMysteryChest, bag.rerollTicket, bag.bonusPlay], [2, 1, 1, 1]);
  assert.equal(store.getStarBalance(a.id), 20, '幸運星 ×2 = +20 能量星星（不經每日結算）');
  assert.ok(store.data.adventure.ledger.some(x => x.reason === '神諭祝福：幸運星' && x.delta === 20));
  assert.deepEqual([ls.kind, ls.qty, ls.message, ls.seen], ['luckyStar', 2, '好棒！', false]);
  assert.equal(store.getTotal(a.id), 500, '不扣生活點數');
  assert.equal(store.getTreasureBoughtThisWeek(a.id), 0, '不算寶物商店每週件數');
  assert.equal(store.getUnseenBlessings(a.id).length, 5);
  assert.equal(store.getUnseenBlessings(b.id).length, 0, '另一位孩子不受影響');
  store.markBlessingsSeen(a.id);
  assert.equal(store.getUnseenBlessings(a.id).length, 0);
  assert.equal(store.getBlessings().length, 5);
  assert.equal(store.data.adventure.itemLog.filter(x => x.action === 'grant' && x.source === '神諭祝福').length, 5);
});

test('神諭祝福收回：當天可收回、只收回還沒用掉的、星星不變負數、孩子不再看到領取畫面、存檔保留', () => {
  const { store, a, setDate } = tsStore();
  store.setParentPin('1234');
  const c = store.sendBlessing(a.id, 'chest', 3);
  store.random = () => 0.1;
  store.openChest(a.id, 'chest');                          // 用掉 1 個（開出 2 星）
  let r = store.revokeBlessing(c.id);
  assert.deepEqual(r, { taken: 2, used: 1, stars: false });
  assert.equal(store.getPlayer(a.id).bag.chest, 0);
  assert.equal(store.getUnseenBlessings(a.id).length, 0, '收回後不顯示領取畫面');
  assert.equal(store.data.adventure.itemLog.find(x => x.action === 'grant' && x.source === '神諭祝福').qty, 1, '取得紀錄改成實際留下的份數');
  assert.throws(() => store.revokeBlessing(c.id), /已經收回/);
  // 幸運星：星星花掉一部分 → 只收回剩下的，不變負數
  const ls = store.sendBlessing(a.id, 'luckyStar', 2);     // +20 星
  const left = store.getStarBalance(a.id) - 15;
  store._ledger(a.id, -15, '測試花掉');
  r = store.revokeBlessing(ls.id);
  assert.deepEqual(r, { taken: left, used: 20 - left, stars: true });
  assert.equal(store.getStarBalance(a.id), 0);
  assert.ok(store.data.adventure.ledger.some(x => x.reason === '收回神諭祝福：幸運星' && x.delta === -left));
  // 全部收回：紀錄刪掉
  const m = store.sendBlessing(a.id, 'mysteryChest', 1);
  assert.deepEqual(store.revokeBlessing(m.id), { taken: 1, used: 0, stars: false });
  assert.equal(store.data.adventure.itemLog.filter(x => x.item === 'mysteryChest' && x.source === '神諭祝福').length, 0);
  // 存檔重新載入後保留收回狀態
  const s2 = new Store({ storage: store.storage, seed: false, now: () => store.now() });
  assert.deepEqual(s2.getBlessings().find(x => x.id === m.id).revoked.taken, 1);
  // 隔天不能收回；沒密碼不能收回
  const t = store.sendBlessing(a.id, 'rerollTicket', 1);
  setDate('2026-11-07T09:00:00');
  assert.throws(() => store.revokeBlessing(t.id), /只能收回今天/);
  store.lockParent && store.lockParent();
  if (store.lockParent) assert.throws(() => store.revokeBlessing(t.id), /需要家長密碼|只能收回今天/);
});

test('寶箱庫存：一般寶箱沿用地圖寶箱內容；神諭祝福的神祕寶箱免鑰匙、開出特殊道具；紀錄開箱結果', () => {
  const { store, a } = tsStore();
  store.setParentPin('1234');
  store.sendBlessing(a.id, 'chest', 3);
  store.sendBlessing(a.id, 'mysteryChest', 2);
  store.sendBlessing(a.id, 'chest', 1);
  const seq = [0.1, 0.5, 0.6, 0.8, 0.9, 0.0, 0.999];
  store.random = () => seq.shift();
  let r = store.openChest(a.id, 'chest');              // 0.1 → 星星，0.5 → 3＋3 ＝ 6 星（2026-11-24 寶箱變大：3～8）
  assert.equal(r.stars, 6); assert.equal(store.getStarBalance(a.id), 6);
  r = store.openChest(a.id, 'chest');                  // 0.6 → 溜冰鞋
  assert.deepEqual(r.items, { skates: 1 });
  r = store.openChest(a.id, 'chest');                  // 0.8 → 6 面骰
  assert.deepEqual(r.items, { d6: 1 });
  r = store.openChest(a.id, 'chest');                  // 0.9 → 12 面骰（新增）
  assert.deepEqual(r.items, { d12: 1 });
  assert.throws(() => store.openChest(a.id, 'chest'), /沒有這種寶箱/);
  assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'skates');    // 0.0 → 第一項
  assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'door');      // 0.999 → 最後一項；只有金島時不開出呼叫專機
  assert.equal(store.getPlayer(a.id).bag.airplane, 0);
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 0, '沒有用到鑰匙');
  assert.equal(store.data.adventure.itemLog.filter(x => x.action === 'open').length, 6);
  // 2026-12-02 家長：一般道具 4×17.5%、小遊戲道具 4×5%、飛行翼 7%、傳送門 3%（呼叫專機另外加，還沒開放先不開出）
  const w = Object.fromEntries(G.MYSTERY_POOL.map(x => [x.id, x.weight]));
  assert.equal(G.MYSTERY_POOL.filter(x => x.id !== 'airplane' && !['earth', 'gold', 'wood'].includes(x.island) && x.id !== 'trainTicket').reduce((s, x) => s + x.weight, 0), 1000);   // 2026-12-20 土島的購物籃（權重 50）另外加，其他道具權重不變
  assert.deepEqual([w.skates, w.magicDice, w.luckyMedal, w.shield, w.starCall, w.pineHide, w.bubbleNet, w.lavaShoes, w.wings, w.door], [175, 175, 175, 175, 50, 50, 50, 50, 70, 30]);
});

test('神諭祝福／寶箱紀錄：存檔遷移、刪除孩子一併刪除', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], parentPin: { salt: 'x', hash: 'zz' }, adventure: {
    blessings: [{ id: 'b1', childId: 'c', kind: 'chest', qty: 2, message: '讚' }, { id: 'b2', childId: 'x', kind: 'chest' }],
    itemLog: [{ id: 'l1', childId: 'c', action: 'open', item: 'chest' }] } });
  assert.deepEqual(d.adventure.blessings.map(x => [x.id, x.qty, x.message, x.seen]), [['b1', 2, '讚', false]]);
  assert.equal(d.adventure.itemLog.length, 1);
  assert.equal(d.parentPin, null, '格式不對的密碼資料不採用');
  const { store, a } = tsStore();
  store.setParentPin('1234');
  store.sendBlessing(a.id, 'chest', 1);
  store.deleteChild(a.id);
  assert.deepEqual([store.data.adventure.blessings.length, store.data.adventure.itemLog.length], [0, 0]);
});

// ---------- 設定：自動備份與還原 ----------
test('自動備份：每天第一次開啟存一份、同一天不重複、保留最近 7 天', async () => {
  const storage = memoryStorage(), snapBackend = memorySnapBackend();
  const clock = { t: new Date('2026-11-01T09:00:00').getTime() };
  const open = async () => { const st = new Store({ storage, seed: false, now: () => new Date(clock.t), snapBackend }); await st.snapReady; return st; };
  let s = await open();
  s.addChild({ name: '小安' });
  assert.equal(s.getSnapshots().length, 1, '第一次開啟有 1 份');
  await open(); await open();
  assert.equal((await open()).getSnapshots().length, 1, '同一天不重複');
  for (let d = 2; d <= 10; d++) { clock.t = new Date('2026-11-' + String(d).padStart(2, '0') + 'T09:00:00').getTime(); s = await open(); }
  const snaps = s.getSnapshots();
  assert.equal(snaps.length, 7, '只保留 7 天');
  assert.deepEqual(snaps.map(x => x.date), ['2026-11-10', '2026-11-09', '2026-11-08', '2026-11-07', '2026-11-06', '2026-11-05', '2026-11-04']);
  assert.ok(!('data' in snaps[0]), '清單不含資料本體');
  assert.equal(snaps[0].summary.children, 1);
  assert.equal((await snapBackend.list()).length, 7, '備份區實際也只剩 7 份');
});

test('還原到前一天：整個 App 回到那天開始時；需家長密碼；還原前自動備份，可再還原回來', async () => {
  const storage = memoryStorage(), snapBackend = memorySnapBackend();
  const clock = { t: new Date('2026-11-06T09:00:00').getTime() };
  const open = async () => { const st = new Store({ storage, seed: false, now: () => new Date(clock.t), snapBackend }); await st.snapReady; return st; };
  let s = await open();
  const c = s.addChild({ name: '小安', startPoints: 100 });
  const it = s.addItem({ kind: 'bonus', name: '加', points: 20 });
  s.recordItem(c.id, it.id);                                  // 11/6：120 點
  clock.t = new Date('2026-11-07T09:00:00').getTime();
  s = await open();                                           // 11/7 開始時備份（120 點）
  s.recordItem(c.id, it.id); s.recordItem(c.id, it.id);      // 11/7：160 點
  s.getPlayer(c.id).bag.shield = 2; s.save();
  const snap7 = s.getSnapshots().find(x => x.date === '2026-11-07');
  assert.throws(() => s.restoreSnapshot(snap7.id), /需要家長密碼/);
  s.setParentPin('1234');
  await s.restoreSnapshot(snap7.id);
  assert.equal(s.getTotal(c.id), 120, '回到 11/7 開始時');
  assert.equal(s.getPlayer(c.id).bag.shield, 0, '背包也回去');
  const before = s.getSnapshots().find(x => x.kind === 'before');
  assert.ok(before, '還原前自動備份');
  await s.restoreSnapshot(before.id);
  assert.equal(s.getTotal(c.id), 160, '可以再還原回來');
  assert.equal(s.getSnapshots().filter(x => x.kind === 'before').length, 1, '還原前只保留最新一份');
  assert.equal((await open()).getTotal(c.id), 160, '重新開啟後仍是還原後的資料');
  await assert.rejects(s.restoreSnapshot('nope'), /找不到/);
});

test('載入備份檔覆蓋前，自動備份目前狀態', async () => {
  const s = new Store({ storage: memoryStorage(), seed: false, now: () => new Date('2026-11-06T10:00:00'), snapBackend: memorySnapBackend() });
  await s.snapReady;
  const c = s.addChild({ name: '小安', startPoints: 77 });
  s.importJSON(JSON.stringify({ children: [{ id: 'z', name: '新的' }] }));
  assert.equal(s.getChildren()[0].name, '新的');
  const before = s.getSnapshots().find(x => x.kind === 'before');
  assert.ok(before, '覆蓋前的狀態已複製');
  s.setParentPin('1234');
  await s.restoreSnapshot(before.id);
  assert.equal(s.getTotal(c.id), 77, '覆蓋前的資料可以找回');
});

test('自動備份（沒有 IndexedDB 時改用 localStorage）：空間不足時先刪最舊的每日備份，主資料不受影響', async () => {
  const inner = memoryStorage();
  let limit = Infinity;
  const storage = { getItem: (k) => inner.getItem(k), setItem: (k, v) => { if (k.endsWith('-snapshots') && v.length > limit) throw new Error('QuotaExceeded'); inner.setItem(k, v); }, removeItem: (k) => inner.removeItem && inner.removeItem(k) };
  const clock = { t: new Date('2026-11-01T09:00:00').getTime() };
  const open = async () => { const st = new Store({ storage, seed: false, now: () => new Date(clock.t) }); await st.snapReady; return st; };
  let s = await open(); s.addChild({ name: '小安' });
  assert.equal(s._snaps.kind, 'local', 'Node 沒有 IndexedDB → localStorage');
  for (let d = 2; d <= 4; d++) { clock.t = new Date('2026-11-0' + d + 'T09:00:00').getTime(); s = await open(); }
  assert.equal(s.getSnapshots().length, 4);
  limit = inner.getItem('cgp-data-snapshots').length;          // 剛好放得下 4 份
  clock.t = new Date('2026-11-05T09:00:00').getTime(); s = await open();
  const dates = s.getSnapshots().map(x => x.date);
  assert.equal(dates[0], '2026-11-05', '最新的有存進去');
  assert.ok(!dates.includes('2026-11-01'), '最舊的被刪掉');
  assert.equal(s.getChildren().length, 1, '主資料不受影響');
});

test('舊版存在 localStorage 的備份會搬到新的備份區並釋放空間', async () => {
  const storage = memoryStorage();
  storage.setItem('cgp-data-snapshots', JSON.stringify([{ id: 'old1', kind: 'daily', date: '2026-11-05', ts: 1, summary: { children: 0, records: 0 }, data: '{"children":[]}' }]));
  const backend = memorySnapBackend(); backend.kind = 'indexeddb';   // 模擬 IndexedDB
  const s = new Store({ storage, seed: false, now: () => new Date('2026-11-06T09:00:00'), snapBackend: backend });
  await s.snapReady;
  assert.deepEqual(s.getSnapshots().map(x => x.id).sort().filter(x => x === 'old1'), ['old1'], '舊備份搬過來');
  assert.equal(storage.getItem('cgp-data-snapshots'), null, 'localStorage 的舊備份已刪除');
});

test('容量警告：主資料超過約 3.5MB 標記接近上限；存不進去時記錄錯誤', () => {
  const inner = memoryStorage();
  let fail = false;
  const storage = { getItem: (k) => inner.getItem(k), setItem: (k, v) => { if (fail) throw new Error('QuotaExceeded'); inner.setItem(k, v); }, removeItem: (k) => inner.removeItem(k) };
  const s = new Store({ storage, seed: false, snapBackend: memorySnapBackend() });
  s.addChild({ name: '小安' });
  assert.equal(s.storageNearFull, false);
  s.data.items.push({ id: 'big', kind: 'bonus', name: 'x'.repeat(STORAGE_WARN_CHARS), points: 1, childIds: 'all' });
  s.save();
  assert.equal(s.storageNearFull, true);
  fail = true; s.save();
  assert.ok(s.storageError, '存不進去時有錯誤');
});

test('神奇骰子：12 面、不占每日 3 次、每天最多 1 顆、隔天可再用', () => {
  const { store, a, push, setDate } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.magicDice = 2; bag.d6 = 3;
  push(face(2), face(2), face(2));
  store.rollDice(a.id, 'd6'); store.rollDice(a.id, 'd6'); store.rollDice(a.id, 'd6');
  assert.equal(store.getRollsLeft(a.id), 0);
  push(face(5, 12));
  const r = store.rollDice(a.id, 'magic');
  assert.deepEqual([r.value, r.from, store.getPlayer(a.id).pos], [5, 6, 11]);
  assert.equal(store.getRollsToday(a.id), 3, '不占每日 3 次');
  assert.throws(() => store.rollDice(a.id, 'magic'), /每天最多用 1 顆/);
  assert.equal(bag.magicDice, 1);
  setDate('2026-11-07T10:00:00');
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 10 }); store.recordItem(a.id, it.id); store.settleToday(a.id);
  push(face(1, 12));
  assert.equal(store.rollDice(a.id, 'magic').value, 1, '隔天可再用');
  assert.ok(store.data.adventure.itemLog.some(x => x.action === 'use' && x.item === 'magicDice'));
});

test('命運重骰券：擲出後可重擲一次（用原骰子）、以新結果為準、不加次數、重新整理後可繼續', () => {
  const { store, a, push, storage } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.d6 = 2; bag.rerollTicket = 2;
  push(face(2), face(5));
  const pr = store.prepareRoll(a.id, 'd6');
  assert.deepEqual([pr.value, pr.sides, store.getPlayer(a.id).pos], [2, 6, 0], '擲出但還沒前進');
  assert.throws(() => store.prepareRoll(a.id, 'd6'), /先完成上一次擲骰/);
  assert.throws(() => store.useSkates(a.id), /先完成上一次擲骰/);
  // 重新整理：待前進的結果仍在
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getPlayer(a.id).pendingRoll.value, 2);
  const rr = store.rerollPending(a.id);
  assert.deepEqual([rr.old, rr.value, rr.sides], [2, 5, 6], '用 6 面骰重擲');
  assert.throws(() => store.rerollPending(a.id), /只能用 1 張/);
  const res = store.commitRoll(a.id);
  assert.deepEqual([res.value, store.getPlayer(a.id).pos], [5, 5], '以新結果前進');
  assert.equal(store.getRollsToday(a.id), 1, '重擲不額外占次數');
  assert.equal(bag.rerollTicket, 1);
  assert.equal(store.data.adventure.rolls[0].value, 5, '擲骰紀錄更新為新結果');
  assert.throws(() => store.rerollPending(a.id), /沒有可以重擲/);
});

test('再來 3 次：今天額外 +3 擲骰、+3 小遊戲；不跨日', () => {
  const { store, a, push, setDate } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.d6 = 10; bag.bonusPlay = 1;
  push(face(1), face(1), face(1));
  store.rollDice(a.id, 'd6'); store.rollDice(a.id, 'd6'); store.rollDice(a.id, 'd6');
  assert.throws(() => store.rollDice(a.id, 'd6'), /今天已經擲了 3 次/);
  assert.deepEqual(store.activateBonusPlay(a.id), { rolls: 3, games: 3 });
  assert.equal(bag.bonusPlay, 0);
  push(face(1));
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.kind, 'bonus');
  assert.equal(store.getRollsToday(a.id), 3, '基本次數不變');
  assert.deepEqual(store.getBonusQuota(a.id), { rolls: 2, games: 3 });
  // 小遊戲：今天已玩過基本 1 次後，停到小遊戲格可用額外場次
  store.data.adventure.minigames.push({ id: 'm0', childId: a.id, date: store.today(), status: 'done', caught: 1, stars: 1, ts: 1 });
  store.setPlayerTile(a.id, 6);
  push(face(1), 0.9);                                          // 0.9 → 這場玩抓住星星（金島各 1/2 機率）
  const r2 = store.rollDice(a.id, 'd6');                       // 第 7 格小遊戲
  assert.ok(r2.event.minigame && r2.event.minigame.bonus, '額外場次');
  assert.equal(store.getBonusQuota(a.id).games, 2);
  assert.equal(store.finishMinigame(a.id, 4).stars, 2);
  setDate('2026-11-07T10:00:00');
  assert.deepEqual(store.getBonusQuota(a.id), { rolls: 0, games: 0 }, '隔天失效');
});

test('飛行翼：前進 20 格、到第 30 格就停、落點觸發事件、不算擲骰', () => {
  const { store, a } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.wings = 2;
  store.getPlayer(a.id).story.rail = '2026-01-01';          // 2026-12-19 第 30、48 格改成走到就停：先當作完成
  store.getPlayer(a.id).story.gemsort = '2026-01-01';
  store.setPlayerTile(a.id, 2);
  store.random = () => 0.5;                                  // 機會卡抽到礦石（不移動）
  const r = store.useWings(a.id);
  assert.deepEqual([r.from, store.getPlayer(a.id).pos, r.path.length], [2, 22, 20]);
  assert.equal(r.event.type, 'chance', '第 22 格機會格觸發');
  store.useWings(a.id);
  assert.equal(store.getPlayer(a.id).pos, 42, '第 22 → 42 格（第二區）');
  bag.wings = 3; store.useWings(a.id); store.useWings(a.id); store.useWings(a.id);
  assert.equal(store.getPlayer(a.id).pos, END, '42 → 62 → 82 → 100：最後一格就停');
  assert.equal(store.getRollsToday(a.id), 0);
  bag.wings = 1; bag.skates = 1;
  assert.deepEqual(store.getItemLimitsToday(a.id), { move: 0, door: 1, beluga: 3, sub: 1, droneRide: 2 }, '今天已用 5 次前進道具');
  assert.throws(() => store.useWings(a.id), /已經用了 5 次/, '前進類每天最多 5 次');
  assert.throws(() => store.useSkates(a.id), /已經用了 5 次/, '溜冰鞋和飛行翼合計');
  assert.deepEqual([bag.wings, bag.skates], [1, 1], '超過上限不消耗');
  store.data.adventure.itemLog.forEach(x => { x.date = '2026-11-05'; });   // 模擬隔天：重新計算
  store.random = () => 0.5;
  const w = store.useWings(a.id);
  assert.ok(w.lap, '在全島終點用飛行翼：從起點開始新的一輪');
  assert.equal(store.getPlayer(a.id).pos, 20);
});

test('傳送門：傳送到本島指定格子（可跨第一、二區）、落點觸發事件；不能到終點、目前位置、起點', () => {
  const { store, a } = p3Store();
  Object.keys(G.STORIES).forEach(k => { store.getPlayer(a.id).story[k] = true; });   // 劇情任務都完成（傳送門不能跳過未完成的任務格，另有專門測試）
  const bag = store.getPlayer(a.id).bag;
  bag.door = 2;
  store.setPlayerTile(a.id, 3);
  assert.throws(() => store.useDoor(a.id, END), /不能傳送/);
  assert.throws(() => store.useDoor(a.id, 0), /不能傳送/);
  assert.throws(() => store.useDoor(a.id, 3), /已經在這一格/);
  assert.equal(bag.door, 2, '失敗不消耗');
  store.random = () => 0.1;
  const r = store.useDoor(a.id, 12);
  assert.deepEqual([store.getPlayer(a.id).pos, store.getPlayer(a.id).tileId, r.event.type], [12, 'gold-01-012', 'chest']);
  assert.throws(() => store.useDoor(a.id, 40), /每天只能用 1 次/, '傳送門每天最多 1 次');
  assert.equal(bag.door, 1, '超過上限不消耗');
  store.data.adventure.itemLog.forEach(x => { x.date = '2026-11-05'; });   // 模擬隔天：重新計算
  store.useDoor(a.id, 40);
  assert.deepEqual([store.getPlayer(a.id).pos, store.getPlayer(a.id).tileId], [40, 'gold-02-040'], '可以傳送到第二區');
  assert.equal(bag.door, 0);
  assert.throws(() => store.useDoor(a.id, 5), /沒有傳送門/);
});

test('好運金牌（2026-11-24 改版）：下一個寶箱升級成神祕寶箱（免鑰匙）、機會卡抽 2 張，用完失效', () => {
  const { store, a, push } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.luckyMedal = 2; p.bag.d6 = 3;
  store.activateMedal(a.id);
  assert.throws(() => store.activateMedal(a.id), /已經啟用/);
  assert.ok(p.medalArmed);
  store.setPlayerTile(a.id, 4);
  push(face(1), 0.0);                                         // 第 5 格寶箱：升級成神祕寶箱，0.0 → 第一項（溜冰鞋）
  const keys = p.bag.goldenKey;
  const r = store.rollDice(a.id, 'd6');
  assert.ok(r.event.medal && r.event.mysteryUpgrade);
  assert.deepEqual([r.event.stars, r.event.items], [0, { skates: 1 }]);
  assert.match(r.event.text, /升級成 🎁 神祕寶箱/);
  assert.equal(p.bag.goldenKey, keys, '不用鑰匙');
  assert.equal(p.stats.mystery, 1);
  assert.equal(p.medalArmed, false, '用完失效');
  push(face(4), 0.99);                                        // 第 9 格機會：沒有金牌只抽 1 張
  assert.equal(store.rollDice(a.id, 'd6').event.text.split('\n').length, 1);
  store.activateMedal(a.id);
  store.setPlayerTile(a.id, 14);
  push(face(1), 0.3, 0.5);                                    // 第 15 格機會：礦石 ＋ 6 面骰
  const r3 = store.rollDice(a.id, 'd6');
  assert.equal(r3.event.text.split('\n').length, 2, '機會卡抽 2 張');
  assert.deepEqual([r3.event.stars, r3.event.items.d6], [2, 1]);
});

test('防護罩：自動擋住命運卡後退並消耗；路障不消耗', () => {
  const { store, a, push } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.shield = 1; p.bag.d6 = 2;
  store.setPlayerTile(a.id, 11);
  push(face(3), 0.8, 0.9);                                    // 第 14 格命運：後退
  const r = store.rollDice(a.id, 'd6');
  assert.ok(r.event.shielded);
  assert.deepEqual([store.getPlayer(a.id).pos, r.event.backPath.length, p.bag.shield], [14, 0, 0]);
  store.setPlayerTile(a.id, 18);
  p.bag.shield = 1;
  push(face(3), 0.95, 0);                                     // 第 21 格命運：路障
  store.rollDice(a.id, 'd6');
  assert.equal(p.bag.shield, 1, '路障不消耗防護罩');
});

test('Phase 4A 存檔遷移：擲骰種類、好運金牌、待前進擲骰、額外次數', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], adventure: {
    rolls: [{ id: 'r', childId: 'c', date: '2026-11-06', die: 'd6', value: 3 }],
    bonusQuota: [{ id: 'q', childId: 'c', date: '2026-11-06', rolls: 2, games: 1 }],
    players: { c: { pos: 3, medalArmed: true, pendingRoll: { rollId: 'r', die: 'd12', sides: 12, value: 9 }, bag: {} } } } });
  assert.equal(d.adventure.rolls[0].kind, 'base', '舊擲骰紀錄算基本次數');
  assert.deepEqual(d.adventure.bonusQuota.map(q => [q.rolls, q.games]), [[2, 1]]);
  assert.equal(d.adventure.players.c.medalArmed, true);
  assert.deepEqual([d.adventure.players.c.pendingRoll.value, d.adventure.players.c.pendingRoll.sides], [9, 12]);
  assert.equal(migrate({ children: [{ id: 'c' }], adventure: { players: { c: {} } } }).adventure.players.c.pendingRoll, null);
});

// ---------- 寶物商店 Phase 4B：地圖神祕寶箱、黃金鑰匙、寶物磁鐵、里程碑、機會卡擴充 ----------
test('機會卡擴充：小寶箱 +1～3 星、撿到溜冰鞋', () => {
  const { store, a, push } = p3Store();
  const bag = store.getPlayer(a.id).bag; bag.d6 = 2;
  store.setPlayerTile(a.id, 2);
  push(face(1), 0.7, 0.99);                                   // 第 3 格機會：0.7 → 小寶箱，0.99 → 3 星
  let r = store.rollDice(a.id, 'd6');
  assert.match(r.event.text, /小寶箱/); assert.equal(r.event.stars, 3);
  store.setPlayerTile(a.id, 8);
  push(face(1), 0.9);                                         // 第 9 格機會：0.9 → 溜冰鞋
  r = store.rollDice(a.id, 'd6');
  assert.deepEqual(r.event.items, { skates: 1 });
});

test('神祕寶箱（次數用完轉換）：還沒撿走的最多 2 個、隔天才出現在前方還沒走到的格子（不同格）、經過就撿到、要黃金鑰匙才能開', () => {
  const { store, a, push, setDate } = p3Store();
  const p = store.getPlayer(a.id);
  store.data.adventure.minigames.push({ id: 'm0', childId: a.id, date: store.today(), status: 'done', caught: 0, stars: 0, ts: 1 });
  p.bag.d12 = 3;
  for (const from of [4, 14, 21]) { store.setPlayerTile(a.id, from); push(face(3, 12)); store.rollDice(a.id, 'd12'); }   // 第 7、17、24 格小遊戲
  assert.equal(store.data.adventure.mapChests.length, 2, '還沒撿走的最多 2 個');
  assert.equal(store.placeMapChests(a.id), 0, '當天不出現');
  setDate('2026-11-07T10:00:00');
  store.setPlayerTile(a.id, 3);
  store.random = () => 0;                                     // 還沒走到的格子中最前面的空格
  assert.equal(store.placeMapChests(a.id), 2);
  assert.deepEqual(store.getMapChests(a.id).map(c => c.n), [5, 6], '兩個寶箱不放同一格');
  assert.equal(store.takeChestHint(a.id), 2, '進地圖提示一次');
  assert.equal(store.takeChestHint(a.id), 0);
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 10 }); store.recordItem(a.id, it.id); store.settleToday(a.id);
  p.bag.skates = 1;
  store.random = () => 0.5;
  const r = store.useSkates(a.id);                             // 3 → 6：經過第 5 格
  assert.equal(r.found, 2, '經過就撿到');
  assert.equal(p.bag.mysteryChest, 2);
  assert.equal(store.getMapChests(a.id).length, 0);
  assert.throws(() => store.openChest(a.id, 'mysteryChest'), /黃金鑰匙/);
  p.bag.goldenKey = 1;
  const o = store.openChest(a.id, 'mysteryChest');
  assert.ok(o.item);
  assert.deepEqual([p.bag.goldenKey, p.bag.mysteryChest], [0, 1]);
});

test('神祕寶箱：沒撿到一直留著；在後面時後退經過也會撿到', () => {
  const { store, a, push } = p3Store();
  const p = store.getPlayer(a.id);
  store._addMapChest(a.id, 'milestone');
  store.setPlayerTile(a.id, 10);
  store.random = () => 0;
  store.placeMapChests(a.id);                                 // 第 12 格
  p.bag.door = 1;
  store.useDoor(a.id, 13);                                    // 傳送過頭（第 13 格普通格）
  assert.equal(store.getMapChests(a.id).length, 1, '沒撿到一直留著');
  p.bag.d6 = 1;
  const seq = [face(1), 0.8, 0.9];                            // 第 14 格命運：後退 2 格 → 13、12
  store.random = () => seq.shift();
  store.rollDice(a.id, 'd6');
  assert.equal(p.bag.mysteryChest, 1, '後退經過撿到');
});

test('累計得分里程碑：每 +500 黃金鑰匙、每 +1000 神祕寶箱；不補發、不重複、新孩子從起始點數開始', () => {
  const { store } = makeStore();
  const big = store.addItem({ kind: 'bonus', name: '大', points: 300 });
  const pen = store.addItem({ kind: 'penalty', name: '扣', points: 300 });
  const a = store.addChild({ name: 'A', startPoints: 2400 });
  assert.deepEqual(store.data.milestones[a.id], { base: 2400, keys: 0, chests: 0 }, '從起始點數開始算（不補發）');
  store.recordItem(a.id, big.id);                             // +300
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 0);
  const r = store.recordItem(a.id, big.id);                   // +600
  assert.deepEqual(r.milestone, { keys: 1, chests: 0 });
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 1);
  store.recordItem(a.id, pen.id);                             // +300
  store.recordItem(a.id, big.id);                             // +600：不重複發
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 1, '同一門檻不重複發');
  store.recordItem(a.id, big.id);                             // +900
  const r2 = store.recordItem(a.id, big.id);                  // +1200
  assert.deepEqual(r2.milestone, { keys: 1, chests: 1 });
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 2);
  const chest = store.data.adventure.mapChests.find(c => c.source === 'milestone');
  assert.ok(chest && !chest.tileId, '里程碑寶箱等下次進地圖出現');
  assert.equal(store.placeMapChests(a.id), 1, '同一天就可以出現');
  // 舊存檔：載入時從當下累計得分開始，不補發
  const d = migrate({ children: [{ id: 'c', name: 'B', startPoints: 5000 }] });
  const s2 = new Store({ storage: memoryStorage(), seed: false });
  s2.data = d; s2._initMilestones();
  assert.deepEqual(s2.data.milestones.c, { base: 5000, keys: 0, chests: 0 });
});

test('寶物磁鐵：吸前後 5 格內的神祕寶箱或一般寶箱格；吸過的寶箱格再停上去沒有獎勵', () => {
  const { store, a, push } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.magnet = 3; p.bag.d6 = 1;
  store._addMapChest(a.id, 'milestone');
  store.setPlayerTile(a.id, 8);
  store.placeMapChests(a.id);
  Object.assign(store.data.adventure.mapChests[0], { n: 11, tileId: 'gold-01-011' });   // 測試用：放在第 11 格（磁鐵範圍內）
  const targets = store.getMagnetTargets(a.id);
  assert.deepEqual(targets.map(t => [t.type, t.n]), [['tile', 5], ['mystery', 11], ['tile', 12]]);
  const r1 = store.useMagnet(a.id, 'mystery', targets[1].id);
  assert.equal(p.bag.mysteryChest, 1);
  store.random = () => 0.1;
  const r2 = store.useMagnet(a.id, 'tile', 'gold-01-012');
  assert.ok(r2.stars >= 1);
  assert.ok(p.looted.includes('gold-01-012'));
  assert.throws(() => store.useMagnet(a.id, 'tile', 'gold-01-019'), /不在磁鐵範圍/);
  assert.equal(p.bag.magnet, 1);
  const bal = store.getStarBalance(a.id);
  const seq = [face(4)];                                      // 停到第 12 格（已被吸走）
  store.random = () => seq.shift();
  const r = store.rollDice(a.id, 'd6');
  assert.match(r.event.text, /被寶物磁鐵吸走/);
  assert.equal(store.getStarBalance(a.id), bal, '沒有獎勵');
});

test('星星商店：黃金鑰匙、寶物磁鐵（各 10 星）、命運重骰券（15 星，2026-11-24）', () => {
  const { store, a } = p3Store();
  assert.deepEqual(G.SHOP.map(x => [x.id, x.price]), [['d6', 5], ['d12', 10], ['skates', 4], ['goldenKey', 10], ['magnet', 10], ['rerollTicket', 15], ['magicDice', 50], ['wings', 100], ['magicShoes', 40]]);
  store.buyItem(a.id, 'goldenKey'); store.buyItem(a.id, 'magnet');
  assert.deepEqual([store.getPlayer(a.id).bag.goldenKey, store.getPlayer(a.id).bag.magnet, store.getStarBalance(a.id)], [1, 1, 0]);
});

test('Phase 4B 存檔遷移：地圖寶箱、被吸走的寶箱格、里程碑', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], milestones: { c: { base: 100, keys: 2, chests: 1 }, x: { base: 1 } },
    adventure: { mapChests: [{ id: 'm', childId: 'c', source: 'overflow', createdDate: '2026-11-06', tileId: 'gold-01-005', n: 5 }],
      players: { c: { looted: ['gold-01-005'], bag: {} } } } });
  assert.deepEqual(d.milestones, { c: { base: 100, keys: 2, chests: 1 } });
  assert.deepEqual([d.adventure.mapChests[0].n, d.adventure.mapChests[0].source], [5, 'overflow']);
  assert.deepEqual(d.adventure.players.c.looted, ['gold-01-005']);
  assert.equal(d.adventure.players.c.bag.mysteryChest, 0);
});

// ---------- Phase 5：結束今日冒險與今日小結 ----------
test('結束今日冒險：當天鎖住、作廢剩餘擲骰與再來 3 次、道具保留；隔天可再玩', () => {
  const { store, a, push, setDate } = p3Store();
  const p = store.getPlayer(a.id);
  Object.assign(p.bag, { d6: 3, wings: 1, goldenKey: 0 });
  p.bag.bonusPlay = 1; store.activateBonusPlay(a.id);
  push(face(2));
  store.rollDice(a.id, 'd6');
  push(face(1));
  store.prepareRoll(a.id, 'd6');
  assert.throws(() => store.endAdventure(a.id), /先完成這一次擲骰/);
  store.commitRoll(a.id);
  const sum = store.endAdventure(a.id);
  assert.ok(sum.ended);
  assert.equal(store.isAdventureEnded(a.id), true);
  assert.equal(store.canPlayToday(a.id), false);
  assert.throws(() => store.rollDice(a.id, 'd6'), /已經結束/);
  assert.throws(() => store.useWings(a.id), /已經結束/);
  assert.throws(() => store.buyItem(a.id, 'd6'), /已經結束/);
  assert.throws(() => store.endAdventure(a.id), /已經結束/);
  assert.deepEqual(store.getBonusQuota(a.id), { rolls: 0, games: 0 }, '再來 3 次作廢');
  assert.deepEqual([p.bag.d6, p.bag.wings], [1, 1], '道具保留');
  setDate('2026-11-07T10:00:00');
  assert.equal(store.isAdventureEnded(a.id), false);
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 10 }); store.recordItem(a.id, it.id); store.settleToday(a.id);
  assert.ok(store.canPlayToday(a.id), '隔天可再玩');
});

test('今日小結：走了幾格、擲骰次數、星星、道具、小遊戲、特殊任務、神祕寶箱', () => {
  const { store, a, push } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.d6 = 2; p.bag.wings = 1;
  push(face(5), 0.1, 0.0);                                    // 第 5 格寶箱：+3 星（3～8 的最小值）
  store.rollDice(a.id, 'd6');
  store.buyItem(a.id, 'd6');                                  // 用掉 5 星
  store.random = () => 0.2;                                   // 飛到第 25 格
  store.useWings(a.id);
  store.addSpecialTask(a.id, 'praise');
  store._addMapChest(a.id, 'milestone');
  const s = store.getDaySummary(a.id);
  assert.deepEqual([s.startPos, s.endPos, s.moved, s.rolls], [0, 25, 25, 1]);
  assert.deepEqual(s.stars, { settle: 20, gained: 3, spent: 5 });
  assert.deepEqual(s.itemsUsed, { wings: 1 });
  assert.deepEqual(s.specialTasks, ['和所有家人說一句讚美的話和感謝的話']);
  assert.deepEqual(s.chests, { onMap: 0, coming: 1 });
});

test('Phase 5 存檔遷移：結束紀錄、今日起點', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], adventure: {
    dayEnds: [{ id: 'e', childId: 'c', date: '2026-11-06' }, { id: 'x', childId: 'zz', date: '2026-11-06' }],
    players: { c: { dayStart: { date: '2026-11-06', pos: 4 }, bag: {} } } } });
  assert.equal(d.adventure.dayEnds.length, 1);
  assert.deepEqual(d.adventure.players.c.dayStart, { date: '2026-11-06', pos: 4 });
});

// ---------- 金島長地圖：總覽座標、第二區資料（未開放） ----------
test('金島長地圖：1080×5400，第一區在最下方（總覽 y＝4050＋y×1350），四區全部開放', () => {
  const b = G.BOARDS.gold;
  assert.deepEqual(b.world, { width: 1080, height: 5400 });
  assert.deepEqual(G.REGIONS.map(r => [r.id, r.stripY]), [['gold-01', 4050], ['gold-02', 2700], ['gold-03', 1350], ['gold-04', 0]]);
  assert.equal(b.tiles.length, 101, '開放到第 100 格');
  for (const t of b.tiles.slice(0, 31)) { assert.ok(Math.abs(t.gx - t.x * 1080) < 1e-6); assert.ok(Math.abs(t.gy - (4050 + t.y * 1350)) < 1e-6); }
  // Codex 核定版 v3：第 34 格 (540, 4080)、第 35 格 (540, 4010)、第 55 格 (520, 2850)
  assert.deepEqual([b.tiles[34].gx, b.tiles[34].gy, b.tiles[35].gx, b.tiles[35].gy, b.tiles[55].gx, b.tiles[55].gy], [540, 4080, 540, 4010, 520, 2850]);
  assert.deepEqual([b.tiles[56].gx, b.tiles[56].gy, b.tiles[80].gx, b.tiles[80].gy], [526.49, 2780.57, 674.26, 1451.43].map(v => Math.round(v * 10) / 10), '第三區最終座標');
  assert.deepEqual([b.tiles[81].gx, b.tiles[81].gy, b.tiles[100].gx, b.tiles[100].gy], [680, 1382, 540, 520], '第四區：第 81 格在齒輪工坊圖頂端、第 100 格在城堡門前');
  assert.deepEqual([b.tiles[81].regionId, b.tiles[81].y > 1, b.tiles[100].y], ['gold-04', true, 520 / 1350], '第 81 格在第四區背景下方之外（齒輪工坊圖頂端）');
  assert.equal(b.tiles[100].type, 'end');
});

test('金島第二區資料：25 格（31～55）、穩定 ID、格距 64～76、格子類型', () => {
  const t = G.REGION02_TILES;
  assert.equal(t.length, 25);
  assert.deepEqual([t[0].id, t[24].id], ['gold-02-031', 'gold-02-055']);
  const all = [{ gx: 0.535 * 1080, gy: 4050 + 0.225 * 1350 }].concat(t);   // 從第 30 格開始
  for (let i = 1; i < all.length; i++) {
    const d = Math.hypot(all[i].gx - all[i - 1].gx, all[i].gy - all[i - 1].gy);
    assert.ok(d >= 60 && d <= 76, '第 ' + (29 + i) + '→' + (30 + i) + ' 格距 ' + d.toFixed(1));   // 核定版 70～73.2
  }
  const count = t.reduce((o, x) => (o[x.type] = (o[x.type] || 0) + 1, o), {});
  assert.deepEqual(count, { normal: 10, chance: 4, chest: 4, minigame: 3, fate: 3, boundary: 1 });
  assert.equal(t[24].type, 'boundary', '第 55 格為第二區邊界');
  // 模擬開放後：56 個位置（起點＋55 格），第 30 格可通過，第 31 格換算回第二區背景座標
  const open = G.buildGold(true);
  assert.equal(open.tiles.length, 56);
  assert.equal(open.tiles[30].type, 'normal');
  assert.equal(open.tiles[31].regionId, 'gold-02');
  assert.ok(open.tiles[31].y > 1, '第 31～34 格在第一區原圖上（第二區背景下方之外）');
  assert.equal(open.tiles[55].type, 'boundary');
});

test('金島第四區資料：20 格（81～100）、穩定 ID、格距 64～76、格子類型、第 100 格全島終點', () => {
  const t = G.REGION04_TILES;
  assert.equal(t.length, 20);
  assert.deepEqual([t[0].id, t[19].id], ['gold-04-081', 'gold-04-100']);
  const all = [{ gx: 674.3, gy: 1451.4 }].concat(t);   // 從第 80 格開始
  for (let i = 1; i < all.length; i++) {
    const d = Math.hypot(all[i].gx - all[i - 1].gx, all[i].gy - all[i - 1].gy);
    assert.ok(d >= 64 && d <= 76, '第 ' + (79 + i) + '→' + (80 + i) + ' 格距 ' + d.toFixed(1));
  }
  const pick = (ty) => t.filter(x => x.type === ty).map(x => x.order);
  assert.deepEqual([pick('chest'), pick('chance'), pick('fate'), pick('minigame'), pick('end'), pick('boundary')],
    [[85, 91, 97], [83, 89, 95], [87, 93], [90, 99], [100], []]);
  assert.deepEqual(t.filter(x => x.backgroundId === 'region03').map(x => x.order), [81], '第 81 格在齒輪工坊圖上');
  assert.deepEqual([t[19].gx, t[19].gy], [540, 520], '第 100 格在城堡門前');
});

// ---------- 備份提醒 ----------
test('備份提醒：滿 7 天沒匯出才提醒；匯出後重新計算；明天再提醒；沒有孩子不提醒', () => {
  const { store, setDate } = makeStore('2026-11-01T09:00:00');
  assert.equal(store.getBackupStatus().due, false, '沒有孩子不提醒');
  store.addChild({ name: '小安' });
  setDate('2026-11-07T09:00:00');
  assert.deepEqual(store.getBackupStatus(), { days: 6, never: true, due: false });
  setDate('2026-11-08T09:30:00');
  assert.deepEqual(store.getBackupStatus(), { days: 7, never: true, due: true }, '第 7 天提醒');
  store.snoozeBackup();
  assert.equal(store.getBackupStatus().due, false, '明天再提醒');
  setDate('2026-11-09T08:00:00');
  assert.equal(store.getBackupStatus().due, true, '隔天再提醒');
  store.markExported();
  assert.deepEqual(store.getBackupStatus(), { days: 0, never: false, due: false }, '匯出後重新計算');
  setDate('2026-11-16T08:00:00');
  assert.equal(store.getBackupStatus().due, true, '匯出後 7 天再提醒');
  const d = migrate({ children: [{ id: 'c', name: 'B' }] });
  assert.deepEqual([d.backup.lastExportAt, d.backup.since], [0, 0], '舊存檔：載入時才從當下開始算');
});

// ---------- 金島通關與成就 ----------
/** 暫時把第 n 格當成全島終點（第 100 格本身就是終點；保留給其他測試模擬用） */
function withEndTile(store, a, n, fn) {
  const tiles = store.getBoard(a.id).tiles, orig = tiles[n].type;
  tiles[n].type = 'end';
  try { return fn(); } finally { tiles[n].type = orig; }
}

test('金島通關：第一次＝神祕寶箱 ×1（免鑰匙）＋成就；之後＝ +10 星；下一次移動從起點開始', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.d6 = 3;
  withEndTile(store, a, END, () => {
    store.setPlayerTile(a.id, END - 3);
    store.random = () => 0.99;                               // 擲 6 → 停在第 100 格（全島終點）
    const r = store.rollDice(a.id, 'd6');
    assert.deepEqual(r.event.clear, { count: 1, first: true, island: 'gold', name: '金島', goal: '金冠城堡', next: '' }, '木島還沒開放：next 為空');
    assert.equal(p.bag.giftMysteryChest, 1);
    assert.equal(p.goldClears, 1);
    assert.deepEqual(store.checkAchievements(a.id).map(x => x.id).filter(x => x.startsWith('goldClear')), ['goldClear1']);
    const bal = store.getStarBalance(a.id);
    store.random = () => 0.4;                                // 下一次：從起點開始
    const r2 = store.rollDice(a.id, 'd6');
    assert.ok(r2.lap);
    store.setPlayerTile(a.id, END - 3);
    store.random = () => 0.99;
    const r3 = store.rollDice(a.id, 'd6');
    assert.deepEqual([r3.event.clear.count, r3.event.clear.first], [2, false]);
    assert.equal(r3.event.stars, 10);
    assert.equal(p.bag.giftMysteryChest, 1, '第二次不再給寶箱');
    assert.ok(store.getStarBalance(a.id) >= bal + 10);
  });
});

test('成就：28 項三類（冒險 8、收集 7、生活 13）；達成後記錄日期、不重複、不會消失；兩位孩子各自計算', () => {
  const { store, a } = p3Store();
  const b2 = store.addChild({ name: 'B', startPoints: 6000 });
  assert.equal(G.ACHIEVEMENTS.length, 28);
  assert.deepEqual(['adventure', 'collect', 'life'].map(c => G.ACHIEVEMENTS.filter(x => x.cat === c).length), [8, 7, 13]);
  assert.equal(new Set(G.ACHIEVEMENTS.map(x => x.id)).size, 28, '代號不重複');
  assert.equal(new Set(G.ACHIEVEMENTS.map(x => x.name)).size, 28, '名稱不重複');
  assert.deepEqual([...new Set(G.ACHIEVEMENTS.map(x => x.cat))], ['adventure', 'collect', 'life']);
  assert.deepEqual(store.checkAchievements(b2.id).map(x => x.id), ['earn1000', 'earn2000', 'earn3000', 'earn4000', 'earn5000', 'earn6000'], '起始點數也算累計得分；每 1000 分一個；還沒進入冒險：沒有「冒險開始」');
  assert.deepEqual(store.checkAchievements(b2.id), [], '不重複');
  assert.equal(store.getAchievements(a.id).filter(x => x.done).length, 0, '另一位孩子不受影響');
  const p = store.getPlayer(a.id);
  p.maxReached = 40; p.stats.chests = 10; p.stats.mystery = 1;
  store.data.adventure.minigames.push({ id: 'm', childId: a.id, date: store.today(), status: 'done', caught: 22, stars: 8, ts: 1 });
  assert.deepEqual(store.checkAchievements(a.id).map(x => x.id), ['advStart', 'reachR2', 'chest1', 'chests10', 'mystery1', 'catch5', 'catch10'], '進入過冒險：得到「冒險開始」');
  p.maxReached = 0;
  assert.equal(store.getAchievements(a.id).find(x => x.id === 'reachR2').done, true, '達成後不會消失');
  assert.equal(store.getAchievements(a.id).find(x => x.id === 'reachR2').date, '2026-11-06');
});

test('成就：寶箱與神祕寶箱計數、最遠格子、連續 7 天冒險、5 個特殊任務', () => {
  const { store, a, setDate } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.d6 = 1;
  store.setPlayerTile(a.id, 4);
  store.random = () => 0.1;                                  // 擲 1 → 第 5 格寶箱
  store.rollDice(a.id, 'd6');
  assert.equal(p.stats.chests, 1);
  assert.equal(p.maxReached, 5);
  p.bag.giftMysteryChest = 1; store.openChest(a.id, 'giftMysteryChest');
  assert.equal(p.stats.mystery, 1);
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 5 });
  for (let d = 7; d <= 12; d++) { setDate('2026-11-' + String(d).padStart(2, '0') + 'T10:00:00'); store.recordItem(a.id, it.id); store.settleToday(a.id); }
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'streak7'), '11/6～11/12 連續 7 天');
  assert.ok(!store.getAchievements(a.id).find(x => x.id === 'special1').done);
  store.completeSpecialTask(store.addSpecialTask(a.id, 'chore').task.id);
  assert.deepEqual(store.checkAchievements(a.id).map(x => x.id), ['special1'], '完成第 1 個特殊任務');
  for (const k of ['praise', 'helper']) store.completeSpecialTask(store.addSpecialTask(a.id, k).task.id);
  setDate('2026-11-20T10:00:00');
  store.completeSpecialTask(store.addSpecialTask(a.id, 'chore').task.id);
  assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'special5'));
  store.completeSpecialTask(store.addSpecialTask(a.id, 'praise').task.id);
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'special5'));
});

test('成就與通關存檔遷移', () => {
  const d = migrate({ children: [{ id: 'c', name: 'B' }], achievements: { c: { goldClear1: { date: '2026-11-06', ts: 1 } }, x: { a: {} } },
    adventure: { players: { c: { pos: 12, goldClears: 2, stats: { chests: 3 }, bag: {} } } } });
  assert.deepEqual(d.achievements, { c: { goldClear1: { date: '2026-11-06', ts: 1 } } });
  const p = d.adventure.players.c;
  assert.deepEqual([p.goldClears, p.maxReached, p.stats.chests, p.stats.mystery], [2, 12, 3, 0], '最遠格子至少是目前位置');
});

test('金島第三區資料：25 格（56～80）、穩定 ID、格距 64～76、格子類型（家長確認版）', () => {
  const t = G.REGION03_TILES;
  assert.equal(t.length, 25);
  assert.deepEqual([t[0].id, t[24].id], ['gold-03-056', 'gold-03-080']);
  const all = [{ gx: 520, gy: 2850 }].concat(t);   // 從第 55 格開始
  for (let i = 1; i < all.length; i++) {
    const d = Math.hypot(all[i].gx - all[i - 1].gx, all[i].gy - all[i - 1].gy);
    assert.ok(d >= 64 && d <= 76, '第 ' + (54 + i) + '→' + (55 + i) + ' 格距 ' + d.toFixed(1));
  }
  const pick = (ty) => t.filter(x => x.type === ty).map(x => x.order);
  assert.deepEqual([pick('chest'), pick('chance'), pick('fate'), pick('minigame'), pick('boundary')],
    [[60, 67, 74, 78], [58, 64, 70, 77], [66, 69, 76], [62, 72, 79], [80]]);
  assert.deepEqual(t.filter(x => x.backgroundId === 'region02').map(x => x.order), [56, 57], '第 56、57 格在水晶礦谷圖上');
});

test('重新結算今天：只補發差額（含新的加碼星星）、不重複發放、分數變少不扣回、需要家長密碼', () => {
  const { store, a } = p3Store();
  const x = store.getSettlement(a.id), bal = store.getStarBalance(a.id);
  assert.equal(store.getResettlePreview(a.id).added, 0, '沒有新分數：不用補發');
  store.lockParent();
  assert.throws(() => store.resettleToday(a.id), /家長密碼/);
  store.allowPinReset();                                   // 測試用：直接解鎖家長權限
  const it = store.addItem({ kind: 'bonus', name: '補', points: 23 });
  store.recordItem(a.id, it.id);
  const pv = store.getResettlePreview(a.id);
  assert.equal(pv.base, Math.ceil((x.net + 23) / 5) - x.baseStars);
  const r = store.resettleToday(a.id);
  assert.equal(r.added, pv.added);
  assert.equal(store.getStarBalance(a.id), bal + pv.added);
  assert.equal(store.data.adventure.settlements.filter(s => s.childId === a.id).length, 1, '仍是同一筆結算');
  assert.equal(store.resettleToday(a.id).added, 0, '不重複發放');
  const pen = store.addItem({ kind: 'penalty', name: '扣', points: -50 });
  store.recordItem(a.id, pen.id);
  assert.equal(store.resettleToday(a.id).added, 0, '分數變少不扣回');
  assert.equal(store.getStarBalance(a.id), bal + pv.added);
});

test('前進道具每日上限：溜冰鞋＋飛行翼合計 5 次（不占擲骰），隔天重新計算；傳送門每天 1 次', () => {
  const { store, a } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  assert.deepEqual([G.MOVE_DAILY_LIMIT, G.DOOR_DAILY_LIMIT], [5, 1]);
  bag.skates = 6; bag.wings = 1;
  store.random = () => 0.5;
  for (let i = 0; i < 4; i++) store.useSkates(a.id);
  assert.equal(store.getItemLimitsToday(a.id).move, 1);
  store.useWings(a.id);
  assert.equal(store.getItemLimitsToday(a.id).move, 0);
  assert.throws(() => store.useSkates(a.id), /明天再用/);
  assert.equal(bag.skates, 2);
  assert.equal(store.getRollsToday(a.id), 0, '不占每日 3 次擲骰');
  assert.equal(store.getDaySummary(a.id).itemsUsed.skates, 4, '今日小結列出溜冰鞋使用次數');
});

test('撤銷、取消勾選、刪除、修改紀錄：收回條件不成立的分數與特殊任務成就；冒險類不收回；再達成可重新獲得', () => {
  const { store, a } = p3Store();
  store.allowPinReset();
  const t1 = store.addSpecialTask(a.id, 'chore').task;
  store.completeSpecialTask(t1.id);
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'special1'));
  const rec = store.getSpecialDoneRecord(t1.id);
  assert.deepEqual(store.achievementLossIfChanged(rec.id).map(x => x.id), ['special1'], '預覽：撤銷會收回「第一個特殊任務」');
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'special1').done, '預覽不改資料');
  const u = store.undoLast(a.id);
  assert.equal(u.refId, 'special:' + t1.id);
  assert.deepEqual(store.lastRevoked.map(x => x.id), ['special1']);
  assert.ok(!store.getAchievements(a.id).find(x => x.id === 'special1').done, '撤銷後成就收回');
  assert.equal(store.getSpecialTasks(a.id).find(x => x.id === t1.id).status, 'active', '特殊任務恢復未完成');
  // 再完成一次：重新獲得
  store.completeSpecialTask(t1.id);
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'special1'), '再達成可以重新獲得');
  store.uncompleteSpecialTask(t1.id);
  assert.deepEqual(store.lastRevoked.map(x => x.id), ['special1'], '取消勾選也收回');
  // 分數成就：刪除或改小紀錄
  const big = store.addItem({ kind: 'bonus', name: '大', points: 1000 });
  const r2 = store.recordItem(a.id, big.id);
  store.getPlayer(a.id).maxReached = 40;
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'earn1000'));
  assert.deepEqual(store.achievementLossIfChanged(r2.id, { points: 10 }).map(x => x.id), ['earn1000'], '預覽：改小會收回');
  store.updateRecord(r2.id, { points: 10 });
  assert.deepEqual(store.lastRevoked.map(x => x.id), ['earn1000']);
  store.updateRecord(r2.id, { points: 1000 });
  store.checkAchievements(a.id);
  store.deleteRecord(r2.id);
  assert.deepEqual(store.lastRevoked.map(x => x.id), ['earn1000'], '刪除也收回');
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'reachR2').done, '冒險類成就不收回');
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'advStart').done);
  store.getPlayer(a.id).maxReached = 0;
  assert.deepEqual(store.revokeAchievements(a.id), [], '冒險進度回到起點也不收回');
});

// ---------- 換島機制（木島等地圖到貨後開放） ----------
/** 測試用：複製金島地圖當作「木島」（格子 ID 改成 wood-…） */
function fakeWood() {
  const g = G.buildGold();
  return { name: '木島', goalName: '精靈巨樹', totalTiles: 100, world: g.world, regions: g.regions,
    tiles: g.tiles.map(t => Object.assign({}, t, { id: t.id.replace('gold', 'wood'), regionId: t.regionId.replace('gold', 'wood') })) };
}
test('換島：木島未開放時通關金島後繼續在金島繞圈；開放後第一次通關 → 下一次出發到木島起點，各島進度分開保存、金島成就不受影響', () => {
  assert.deepEqual(G.ISLAND_ORDER, ['gold', 'wood', 'water', 'fire', 'earth']);
  assert.equal(G.nextIsland('gold'), null, '目前只有金島');
  const { store, a, storage } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.d6 = 5;
  store.setPlayerTile(a.id, END - 3);
  store.random = () => 0.99;
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.type, 'end');
  assert.match(r.event.text, /從起點開始新的一輪/);
  const wood = G.registerBoard('wood', fakeWood());
  try {
    assert.equal(G.nextIsland('gold'), 'wood');
    assert.equal(G.nextIsland('wood'), 'gold', '環狀：木島之後（水火土未開放）回到金島');
    assert.ok(store.checkAchievements(a.id).some(x => x.id === 'reachR4'));
    store.random = () => 0.1;                                   // 擲 1
    const t = store.rollDice(a.id, 'd6');
    assert.deepEqual(t.travel, { island: 'wood', name: '木島' }, '前往木島');
    assert.deepEqual([p.island, p.pos, p.tileId], ['wood', 1, 'wood-01-001'], '從木島起點出發');
    assert.equal(store.getBoard(a.id), wood);
    assert.equal(p.islands.gold.maxReached, 100, '金島進度保存');
    assert.equal(p.maxReached, 1, '木島最遠格子從頭算');
    p.maxReached = 0;
    assert.equal(store.revokeAchievements(a.id).length, 0, '在木島時金島區域成就不受影響');
    assert.equal(store.getAchievements(a.id).find(x => x.id === 'reachR4').done, true);
    // 通關木島：獎勵照算（第一次神祕寶箱），不給「金島通關」；下一次回到金島
    store.data.adventure.rolls = [];                            // 測試用：重設今天的擲骰次數（每日 3 次）
    store.setPlayerTile(a.id, END - 3);
    store.random = () => 0.99;
    const before = p.bag.giftMysteryChest, gc = p.goldClears;
    const w = store.rollDice(a.id, 'd6');
    assert.equal(w.event.title, '🏁 恭喜通關木島！');
    assert.match(w.event.text, /精靈巨樹[\s\S]*前往「金島」/);
    assert.deepEqual([p.islandClears.wood, p.goldClears, p.bag.giftMysteryChest], [1, gc, before + 1]);
    store.random = () => 0.1;
    const back = store.rollDice(a.id, 'd6');
    assert.deepEqual([back.travel.island, p.island, p.pos, p.maxReached], ['gold', 'gold', 1, 100], '回到金島起點，金島最遠紀錄還在');
    // 重新開啟（存檔）後位置正確
    store.save();
    const s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.deepEqual([s2.getPlayer(a.id).island, s2.getPlayer(a.id).tileId], ['gold', 'gold-01-001']);
    // 在木島時存檔重開：金島進度與通關次數都要保留
    s2.getPlayer(a.id).islands.gold = { laps: 1, maxReached: 100 }; s2.getPlayer(a.id).islandClears.wood = 1; s2.save();
    const s3 = new Store({ storage, seed: false, now: () => store.now() });
    assert.deepEqual([s3.getPlayer(a.id).islands.gold, s3.getPlayer(a.id).islandClears], [{ laps: 1, maxReached: 100 }, { wood: 1 }], '各島進度存檔重開保留');
  } finally { delete G.BOARDS.wood; }
});

// ---------- 封存舊紀錄 ----------
test('封存舊紀錄：封存選定日期以前的生活與冒險紀錄；點數、等級、累計得分、能量星星、成就都不變；本週本月不能封存；存檔重開保留', () => {
  const { store, a, setDate, storage } = p3Store(undefined, '2026-03-02T10:00:00');
  store.allowPinReset();
  const it = store.addItem({ kind: 'bonus', name: '好', points: 600 });
  const pen = store.addItem({ kind: 'penalty', name: '壞', points: -50 });
  const rw = store.addReward({ name: '玩具', cost: 100 });
  const t1 = store.addSpecialTask(a.id, 'chore').task;
  store.completeSpecialTask(t1.id);
  store.recordItem(a.id, it.id); store.recordItem(a.id, pen.id);
  store.redeemReward(a.id, rw.id);
  setDate('2026-11-07T10:00:00');
  store.recordItem(a.id, it.id);                                      // 今天也有一筆
  const before = { total: store.getTotal(a.id), earned: store.getEarned(a.id), level: store.getLevel(a.id).level, stars: store.getStarBalance(a.id) };
  store.checkAchievements(a.id);
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'special1').done);
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'earn1000').done);
  // 本週、本月不能封存
  assert.equal(store.getArchiveMaxCutoff(), '2026-11-01');
  assert.equal(store.getArchiveDefaultCutoff(), '2026-05-01', '預設保留最近 6 個月');
  assert.throws(() => store.archiveRecords('2026-11-05'), /本週與本月/);
  store.lockParent();
  assert.throws(() => store.archiveRecords('2026-05-01'), /家長密碼/);
  store.allowPinReset();
  // 3 月的冒險紀錄：擲骰、星星帳、小遊戲（抓到 12 顆）
  const p = store.getPlayer(a.id); p.bag.d6 = 2;
  setDate('2026-03-02T11:00:00');
  store.random = () => 0.1; store.rollDice(a.id, 'd6');
  store.data.adventure.minigames.push({ id: 'mg-old', childId: a.id, date: '2026-03-02', tile: 7, bonus: false, status: 'done', caught: 22, stars: 8, ts: 1 });
  store._ledger(a.id, 12, '小遊戲');
  setDate('2026-11-07T10:00:00');
  store.checkAchievements(a.id);
  const before2 = { total: store.getTotal(a.id), earned: store.getEarned(a.id), stars: store.getStarBalance(a.id) };
  const plan = store.getArchivePlan('2026-05-01');
  assert.ok(plan.records.length >= 3, '3 月的生活紀錄可以封存');
  assert.ok(plan.adventure.settlements.length === 1 && plan.adventure.rolls.length === 1 && plan.adventure.minigames.length === 1 && plan.adventure.ledger.length >= 1, '冒險紀錄一起封存');
  const res = store.archiveRecords('2026-05-01');
  assert.equal(res.count, plan.count);
  assert.equal(store.data.adventure.settlements.filter(x => x.childId === a.id).length, 0);
  assert.equal(store.data.adventure.minigames.length, 0);
  assert.deepEqual({ total: store.getTotal(a.id), earned: store.getEarned(a.id), stars: store.getStarBalance(a.id) }, before2, '能量星星也不變');
  for (const id of ['advStart', 'catch5', 'catch10', 'special1', 'earn1000']) assert.ok(store.getAchievements(a.id).find(x => x.id === id).done, id + ' 仍達成');
  const fresh = new Store({ storage, seed: false, now: () => store.now() });
  fresh.data.achievements = {};
  const again = fresh.checkAchievements(a.id).map(x => x.id);
  assert.ok(['advStart', 'catch10', 'special1', 'earn1000'].every(id => again.includes(id)), '即使重新判定，結轉也讓成就條件成立：' + again);
  assert.ok(res.records.every(r => r.date < '2026-05-01'));
  assert.equal(store.data.records.filter(r => r.date < '2026-05-01').length, 0, '舊紀錄已移除');
  assert.ok(store.data.records.some(r => r.date === '2026-11-07'), '新紀錄保留');
  assert.equal(store.getLevel(a.id).level, before.level, '等級不變');
  assert.deepEqual(store.revokeAchievements(a.id), [], '成就不會因封存被收回');
  assert.equal(store.getSpecialTasks(a.id).find(x => x.id === t1.id).status, 'done', '特殊任務仍是完成');
  assert.throws(() => store.archiveRecords('2026-05-01'), /沒有可以封存/);
  // 存檔重開
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getTotal(a.id), before.total);
  assert.equal(s2.data.carry[a.id].until, '2026-05-01');
});

test('小遊戲獎勵：每 3 顆換 1 顆能量星星、無條件進位、最多 8 星（2026-11-25 原 15）', () => {
  assert.equal(G.MINIGAME_RATE, 3);
  assert.deepEqual([0, 1, 2, 3, 4, 18, 22, 24, 25, 60].map(G.minigameStars), [0, 1, 1, 1, 2, 6, 8, 8, 8, 8]);
});

test('星海傳說：單局抓到 20 顆以上（19 顆不算）', () => {
  const { store, a } = p3Store();
  store.data.adventure.minigames.push({ id: 'm19', childId: a.id, date: store.today(), status: 'done', caught: 19, stars: 7, ts: 1 });
  let ids = store.checkAchievements(a.id).map(x => x.id);
  assert.ok(ids.includes('catch5') && !ids.includes('catch10'), '19 顆：只有星星捕手');
  store.data.adventure.minigames.push({ id: 'm20', childId: a.id, date: store.today(), status: 'done', caught: 20, stars: 7, ts: 2 });
  assert.deepEqual(store.checkAchievements(a.id).map(x => x.id), ['catch10'], '20 顆：星海傳說');
  assert.match(G.ACHIEVEMENTS.find(x => x.id === 'catch10').desc, /20 顆/);
});

test('自動備份：可以刪除不要的一份（需家長密碼），其他不受影響、目前資料不變', async () => {
  const backend = memorySnapBackend();
  let t = new Date('2026-11-01T10:00:00').getTime();
  const store = new Store({ storage: memoryStorage(), seed: false, now: () => new Date(t), snapBackend: backend });
  await store.snapReady;
  store.addChild({ name: 'A' });
  await store.dailySnapshot();
  t = new Date('2026-11-02T10:00:00').getTime();
  await store.dailySnapshot();
  assert.equal(store.getSnapshots().length, 2);
  const target = store.getSnapshots()[1];
  assert.throws(() => store.deleteSnapshot(target.id), /家長密碼/);
  store.allowPinReset();
  await store.deleteSnapshot(target.id);
  assert.deepEqual(store.getSnapshots().map(x => x.date), ['2026-11-02']);
  assert.equal((await backend.list()).length, 1, '儲存區也刪掉');
  assert.equal(store.getChildren().length, 1, '目前資料不變');
  await assert.rejects(() => store.deleteSnapshot('nope'), /找不到/);
});

test('匯出目前規則表（CSV）：欄位與匯入相同；匯出再匯入不會重複、內容不變', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: '小安' }), b = store.addChild({ name: '小樂' });
  store.addItem({ kind: 'bonus', name: '幫忙,"倒垃圾"', points: 3, childIds: 'all' });
  store.addItem({ kind: 'penalty', name: '說謊', points: -10, childIds: [a.id] });
  store.addItem({ kind: 'bonus', name: '特殊表現', points: 0, custom: true, childIds: [a.id, b.id] });
  store.addItem({ kind: 'bonus', name: '表達心情', points: 0, stars: 10 });
  const freqs = [{ type: 'daily' }, { type: 'weekdays' }, { type: 'weekends' }, { type: 'once' }, { type: 'weeklyN', n: 3 }, { type: 'weeklyN', n: 1 }, { type: 'days', days: [1, 3, 5] }];
  freqs.forEach((f, k) => store.addItem({ kind: 'task', name: '任務' + k, points: 5, frequency: f }));
  const csv = rulesToCSV(store.data.items, store.getChildren());
  assert.ok(csv.startsWith('\uFEFF規則ID,規則類型,適用對象,任務或行為,點數變動,計算頻率,額外獎勵'), 'UTF-8 BOM＋與匯入相同的欄位');
  const rows = parseCSV(csv);
  assert.equal(rows.length - 1, store.data.items.length);
  assert.ok(csv.includes('"幫忙,""倒垃圾"""'), '逗號與引號正確跳脫');
  // 匯出的內容再轉回規則：類型、名稱、點數、頻率、星星、適用對象都一致
  const back = csvToRules(csv);
  assert.deepEqual(back.warnings.filter(w => !/沒有點數/.test(w)), []);
  const before = store.data.items.map(i => [i.kind, i.name, i.points, i.custom, i.stars || 0, JSON.stringify(i.kind === 'task' ? i.frequency : null)]);
  const after = back.data.items.map(i => [i.kind, i.name, i.points, !!i.custom, i.stars || 0, JSON.stringify(i.kind === 'task' ? i.frequency : null)]);
  assert.deepEqual(after, before);
  // 匯入回同一個 App：全部是「沒變」，不會新增
  const n = store.data.items.length;
  const r = store.mergeRules(back.data);
  assert.equal(store.data.items.length, n, '不會重複新增');
  assert.equal(r.itemsAdded, 0);
  // 用 Excel 改了分數再匯入 → 更新原本那一條
  const edited = csv.replace('說謊,10,', '說謊,20,');
  store.mergeRules(csvToRules(edited).data);
  assert.equal(store.data.items.find(i => i.name === '說謊').points, -20);
  assert.equal(store.data.items.length, n);
});

test('防護罩：擋住命運卡往回退；推開路障前進 1 格（落點不觸發事件）；沒有防護罩時照舊', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  const tiles = store.getBoard(a.id).tiles;
  // 第 11 格是命運格；路障＝亂數落在 85～100
  p.bag.shield = 2;
  store.setPlayerTile(a.id, 11);
  store.random = () => 0.9;
  let ev = store._resolveTile(a.id, 0);
  assert.equal(ev.card, 'roadblock');
  assert.ok(ev.shielded);
  assert.deepEqual([p.pos, ev.extraPath, p.bag.shield], [12, [12], 1], '推開路障前進 1 格，用掉 1 個');
  assert.match(ev.text, /防護罩推開了路障/);
  assert.equal(tiles[12].type, 'chest', '第 12 格是寶箱，但前進的落點不觸發事件');
  assert.ok(!ev.then);
  // 往回退：擋住
  store.setPlayerTile(a.id, 11);
  store.random = () => 0.7;
  ev = store._resolveTile(a.id, 0);
  assert.deepEqual([ev.card, ev.shielded, p.pos, p.bag.shield], ['back', true, 11, 0]);
  // 沒有防護罩：路障照舊停下
  store.random = () => 0.9;
  ev = store._resolveTile(a.id, 0);
  assert.deepEqual([ev.card, !!ev.shielded, p.pos], ['roadblock', false, 11]);
  assert.match(ev.text, /這次沒有影響/);
});

test('星星呼喚：寶物商店 50 點；從背包使用馬上多一局小遊戲（不占每天 1 次），每天最多 1 個', () => {
  const { store, a, setDate } = tsStore(1000);
  const it = store.addItem({ kind: 'bonus', name: '大', points: 10 });
  store.recordItem(a.id, it.id); store.settleToday(a.id);   // 今天出發冒險
  store.buyTreasure(a.id, 'starCall'); store.buyTreasure(a.id, 'starCall');
  const p = store.getPlayer(a.id);
  assert.equal(p.bag.starCall, 2);
  const mg = store.useStarCall(a.id);
  assert.deepEqual([mg.status, mg.bonus, p.bag.starCall], ['pending', true, 1]);
  assert.equal(store.getMinigameToday(a.id), null, '不占今天的 1 次小遊戲');
  assert.throws(() => store.useStarCall(a.id), /還沒玩完/);
  assert.equal(store.finishMinigame(a.id, 9).stars, 3, '照一般規則換算能量星星');
  assert.throws(() => store.useStarCall(a.id), /每天只能用 1 個/);
  assert.equal(p.bag.starCall, 1, '被擋下時不消耗');
});

test('家長重置今天的次數上限：骰子、小遊戲、前進道具、傳送門、神奇骰子、星星呼喚都重新計算；道具不退回；明天照常；存檔重開保留', () => {
  const { store, a, setDate, storage } = p3Store();
  const p = store.getPlayer(a.id);
  Object.assign(p.bag, { d6: 10, skates: 8, door: 2, magicDice: 2, starCall: 2 });
  Object.keys(G.STORIES).forEach(k => { store.getPlayer(a.id).story[k] = true; });   // 劇情任務都完成（傳送門不能跳過未完成的任務格，另有專門測試）
  store.random = () => 0;
  for (let i = 0; i < 3; i++) store.rollDice(a.id, 'd6');
  for (let i = 0; i < 5; i++) store.useSkates(a.id);
  store.useDoor(a.id, 40); store.rollDice(a.id, 'magic');
  if (store.getPendingMinigame(a.id)) store.finishMinigame(a.id, 3);   // 移動途中停到小遊戲格：先玩完（也就用掉今天的 1 次）
  if (!store.getMinigameToday(a.id)) store.data.adventure.minigames.push({ id: 'daily', childId: a.id, date: store.today(), status: 'done', caught: 3, stars: 1, ts: 1 });
  store.useStarCall(a.id); store.finishMinigame(a.id, 3);
  assert.equal(store.getRollsLeft(a.id), 0);
  assert.deepEqual(store.getItemLimitsToday(a.id), { move: 0, door: 0, beluga: 3, sub: 1, droneRide: 2 });
  assert.ok(store.magicUsedToday(a.id) && store.getMinigameToday(a.id));
  const bag = JSON.stringify(p.bag);
  assert.throws(() => store.resetDailyLimits(a.id), /家長密碼/);
  store.allowPinReset();
  store.resetDailyLimits(a.id);
  assert.equal(store.getRollsLeft(a.id), 3, '骰子 3 次重新計算');
  assert.deepEqual(store.getItemLimitsToday(a.id), { move: 5, door: 1, beluga: 3, sub: 1, droneRide: 2 });
  assert.ok(!store.magicUsedToday(a.id), '神奇骰子可以再用');
  assert.equal(store.getMinigameToday(a.id), null, '小遊戲可以再玩 1 次');
  assert.equal(store._usesToday(a.id, ['starCall']), 0, '星星呼喚可以再用');
  assert.equal(JSON.stringify(p.bag), bag, '道具不退回');
  assert.equal(store.data.adventure.rolls.filter(r => r.childId === a.id).length, 4, '紀錄保留');
  store.rollDice(a.id, 'd6');
  assert.equal(store.getRollsLeft(a.id), 2, '重置後照常計算');
  // 存檔重開仍有效
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getRollsLeft(a.id), 2);
});

test('金島劇情：第一次完成各給 ⭐3、不重複給；四個都完成解鎖「金島小英雄」（更新前已點亮能源塔也算）；存檔重開保留', () => {
  const { store, a, storage } = p3Store();
  const bal = store.getStarBalance(a.id);
  assert.deepEqual(G.storiesOf('gold'), ['ore', 'rail', 'gemsort', 'meal', 'tower'], '2026-12-19 新增第 48 格分類寶石（不算進金島小英雄）');
  assert.equal(store.completeStory(a.id, 'ore'), true);
  assert.equal(store.completeStory(a.id, 'ore'), false, '不重複給');
  assert.equal(store.getStarBalance(a.id), bal + 3);
  store.completeStory(a.id, 'rail');
  assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'goldHero'));
  store.getPlayer(a.id).maxReached = 85;            // 更新前就點亮能源塔
  assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'goldHero'), '2026-11-19 起還要完成齒輪小屋');
  store.completeStory(a.id, 'meal');
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'goldHero'));
  assert.equal(store.getStarBalance(a.id), bal + 9);
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.deepEqual(Object.keys(s2.getPlayer(a.id).story).sort(), ['meal', 'ore', 'rail']);
  assert.throws(() => store.completeStory(a.id, 'nope'), /沒有這個劇情/);
});

test('木島劇情（森林派對）：四個任務（每區 1 個、都在一般格）各給 ⭐3、不重複；四個都完成解鎖「木島小英雄」；不影響金島小英雄；存檔重開保留', () => {
  const { store, a, storage } = p3Store();
  assert.deepEqual(G.storiesOf('wood'), ['pinecone', 'woodpecker', 'flowers', 'chorus', 'treehouse', 'invite', 'party'], '2026-12-19 新增第 20 格啄木鳥、第 50 格合唱團、第 59 格樹屋（不算進木島小英雄）');
  // 每區 1 個：第一區 1～30、第二區 31～55、第三區 56～80、第四區 81～100
  assert.deepEqual(['pinecone', 'flowers', 'invite', 'party'].map(k => G.STORIES[k].tile), [8, 40, 65, 92]);
  const bal = store.getStarBalance(a.id);
  ['pinecone', 'flowers', 'invite'].forEach(k => assert.equal(store.completeStory(a.id, k), true));
  assert.equal(store.completeStory(a.id, 'flowers'), false, '不重複給');
  assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'woodHero'), '還差精靈巨樹');
  store.completeStory(a.id, 'party');
  const got = store.checkAchievements(a.id).map(x => x.id);
  assert.ok(got.includes('woodHero'));
  assert.ok(!got.includes('goldHero'), '木島任務不算金島');
  assert.equal(store.getStarBalance(a.id), bal + 12);
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.deepEqual(Object.keys(s2.getPlayer(a.id).story).sort(), ['flowers', 'invite', 'party', 'pinecone']);
});

test('木島小遊戲「落葉找松果」：木島小遊戲格產生 leaf 小遊戲、每 2 顆松果換 1 星（無條件進位，最多 15 顆 → 8 星，2026-11-25）、不算星星捕手、存檔保留', () => {
  const { store, a, push, storage } = p3Store();
  assert.deepEqual([G.minigameOf('wood'), G.minigameOf('gold')], ['leaf', 'stars']);
  assert.equal(G.LEAF_MAX_FOUND, 15, '3 回合 4＋5＋6 顆');
  assert.deepEqual([0, 1, 2, 3, 15, 99].map(G.leafStars), [0, 1, 1, 2, 8, 8]);
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-01-004'; store.save();
    store.buyItem(a.id, 'd6');
    push(face(3));                                // 擲 3 → 第 7 格小遊戲
    const r = store.rollDice(a.id, 'd6');
    assert.equal(r.event.title, '🎮 小遊戲：落葉找松果');
    assert.equal(store.getPendingMinigame(a.id).game, 'leaf');
    const s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.equal(s2.getPendingMinigame(a.id).game, 'leaf', '重新整理後還是落葉找松果');
    const bal = store.getStarBalance(a.id);
    const m = store.finishMinigame(a.id, 30);
    assert.deepEqual([m.caught, m.stars], [15, 8], '最多 15 顆松果 → 8 星');
    assert.equal(store.getStarBalance(a.id), bal + 8);
    assert.ok(store.data.adventure.ledger.some(x => x.reason === '小遊戲：落葉找松果' || x.note === '小遊戲：落葉找松果' || JSON.stringify(x).includes('落葉找松果')));
    assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'catch5'), '松果不算「星星捕手」');
  } finally { delete G.BOARDS.wood; }
});

test('木島卡片：機會卡／命運卡效果與機率不變，文字換森林主題（藤蔓、發光蘑菇、青苔、森林路障）；金島文字不變', () => {
  const { store, a, push } = p3Store();
  assert.deepEqual(Object.keys(G.CARD_TEXT.wood).sort(), Object.keys(G.CARD_TEXT.gold).sort(), '木島每種卡片都有文字');
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-01-001'; store.save();
    for (let i = 0; i < 4; i++) store.buyItem(a.id, 'd6');
    push(face(2), 0.3);                         // 擲 2 → 第 3 格機會；0.3 → 發光蘑菇 ⭐2
    const bal = store.getStarBalance(a.id);
    const r = store.rollDice(a.id, 'd6');
    assert.equal(r.event.type, 'chance');
    assert.equal(r.event.text, '發現一朵發光蘑菇，得到 ⭐2');
    assert.equal(store.getStarBalance(a.id), bal + 2, '效果和金島一樣 ⭐2');
    store.setPlayerTile(a.id, 1);
    push(face(2), 0);                           // 機會卡 0 → 藤蔓前進 2 格
    const r2 = store.rollDice(a.id, 'd6');
    assert.ok(r2.event.cart && r2.event.extraPath.length === 2);
    assert.match(r2.event.text, /^抓住藤蔓盪過去，額外前進 2 格！/);
    store.setPlayerTile(a.id, 11);
    push(face(3), 0.8, 0.9);                    // 擲 3 → 第 14 格命運；後退 2 格
    const r3 = store.rollDice(a.id, 'd6');
    assert.equal(r3.event.text, '踩到滑滑的青苔，往回滑了 2 格！');
    store.data.adventure.rolls = [];             // 每日 3 骰：測試用清掉
    store.setPlayerTile(a.id, 18);
    store.getPlayer(a.id).story.woodpecker = '2026-01-01';   // 2026-12-19 第 20 格改成走到就停：先當作完成
    push(face(3), 0.95, 0);                     // 第 21 格命運；路障
    const r4 = store.rollDice(a.id, 'd6');
    assert.ok(G.CARD_TEXT.wood.roadblocks.some(t => r4.event.text === '路障：' + t + '（這次沒有影響，下次繼續前進）'), '森林路障');
  } finally { delete G.BOARDS.wood; }
  const { store: s2, a: b, push: push2 } = p3Store();
  s2.buyItem(b.id, 'd6'); s2.setPlayerTile(b.id, 1); push2(face(2), 0.3);
  assert.equal(s2.rollDice(b.id, 'd6').event.text, '發現發光礦石，得到 ⭐2', '金島照舊');
});

test('出發後才拿到的加分：留到下一次進入冒險一起換星星；扣分留在當天；解鎖仍看當天淨得分；不重複發放', () => {
  const { store, setDate } = makeStore('2026-11-08T09:00:00');
  const c = store.addChild({ name: '小安' });
  const plus = store.addItem({ kind: 'bonus', name: '加分', points: 10 });
  const minus = store.addItem({ kind: 'penalty', name: '扣分', points: 5 });
  store.recordItem(c.id, plus.id);                       // 11/8 出發前 +10 → ⭐2
  assert.equal(store.settleToday(c.id).stars, 2);
  // 出發後：特殊任務 +20、加分 +10、扣分 -5（扣分留在當天，不往後帶）
  const t = store.addSpecialTask(c.id, 'chore').task;
  store.completeSpecialTask(t.id);
  store.recordItem(c.id, plus.id);
  store.recordItem(c.id, minus.id);
  assert.equal(store.getStarBalance(c.id), 2, '當天不再發星星');
  // 隔天：當天淨得分 0 → 仍不能出發（只靠昨天留下的加分不解鎖）
  setDate('2026-11-09T09:00:00');
  assert.equal(store.getAdventureStatus(c.id).unlocked, false);
  assert.throws(() => store.settleToday(c.id), /尚未解鎖/);
  // 當天 +10 → 解鎖；昨天出發後的 +30 一起算：ceil(40 / 5) = ⭐8
  store.recordItem(c.id, plus.id);
  assert.equal(store.getAdventureStatus(c.id).previewStars, 8, '預覽也含留下的加分');
  const x = store.settleToday(c.id);
  assert.deepEqual([x.net, x.latePoints, x.baseStars], [10, 30, 8]);
  assert.equal(store.getStarBalance(c.id), 10);
  // 再隔天：已併入的加分不會再算一次
  setDate('2026-11-10T09:00:00');
  store.recordItem(c.id, plus.id);
  assert.equal(store.settleToday(c.id).baseStars, 2, '不重複發放');
});

test('出發後才拿到的加分：家長「重新結算今天」已補發的，隔天不再併入；更新前（11/7 以前）的舊紀錄不補發', () => {
  const { store, setDate } = makeStore('2026-11-08T09:00:00');
  const c = store.addChild({ name: '小安' });
  const plus = store.addItem({ kind: 'bonus', name: '加分', points: 10 });
  store.recordItem(c.id, plus.id);
  store.settleToday(c.id);
  store.recordItem(c.id, plus.id);                       // 出發後 +10
  store.allowPinReset();                                 // 測試用：直接解鎖家長權限
  assert.equal(store.resettleToday(c.id).added, 2, '重新結算補發 ⭐2');
  setDate('2026-11-09T09:00:00');
  store.recordItem(c.id, plus.id);
  assert.equal(store.settleToday(c.id).latePoints, 0, '已補發過，不再併入');
  // 11/6 的舊資料：出發後才記的加分不往後帶
  const old = makeStore('2026-11-06T09:00:00');
  const d = old.store.addChild({ name: '舊' });
  const p2 = old.store.addItem({ kind: 'bonus', name: '加分', points: 10 });
  old.store.recordItem(d.id, p2.id); old.store.settleToday(d.id); old.store.recordItem(d.id, p2.id);
  old.setDate('2026-11-08T09:00:00');
  old.store.recordItem(d.id, p2.id);
  assert.equal(old.store.settleToday(d.id).latePoints, 0);
});

test('金島小遊戲（木島上線前）：各 1/2 機率抓住星星或落葉找松果；木島上線後金島回到抓住星星；未完成的那場重新整理後不變', () => {
  const { store, a, push, storage, setDate } = p3Store();
  for (let i = 0; i < 3; i++) store.buyItem(a.id, 'd6');
  store.setPlayerTile(a.id, 4);
  push(face(3), 0.2);                           // 0.2 < 0.5 → 落葉找松果
  const r = store.rollDice(a.id, 'd6');
  assert.equal(r.event.title, '🎮 小遊戲：落葉找松果');
  assert.equal(store.getPendingMinigame(a.id).game, 'leaf');
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getPendingMinigame(a.id).game, 'leaf', '重新整理後還是同一種');
  assert.equal(store.finishMinigame(a.id, 15).stars, 8, '找松果照松果換算（2 顆 1 星、最多 8）');
  // 隔天：0.7 → 抓住星星
  setDate('2026-11-07T10:00:00');
  const it = store.addItem({ kind: 'bonus', name: 'x', points: 10 });
  store.recordItem(a.id, it.id); store.settleToday(a.id);
  store.setPlayerTile(a.id, 21);
  push(face(3), 0.7);
  assert.equal(store.rollDice(a.id, 'd6').event.title, '🎮 小遊戲：抓住星星');
  assert.equal(store.getPendingMinigame(a.id).game, undefined);
  // 木島上線後：金島只有抓住星星（不用亂數）
  G.registerBoard('wood', fakeWood());
  try {
    assert.equal(G.minigameOf('gold', () => 0), 'stars');
    assert.equal(G.minigameOf('wood', () => 0.9), 'leaf');
  } finally { delete G.BOARDS.wood; }
  assert.equal(G.minigameOf('gold', () => 0.1), 'leaf');
  assert.equal(G.minigameOf('gold'), 'stars', '沒有給亂數（例如只是查詢）時當作抓住星星');
});

test('松果躲躲：寶物商店 50 點、馬上玩一局落葉找松果（不占每天 1 次）、每天最多 1 個、和星星呼喚各自計算、2 顆松果 1 星', () => {
  const { store, a } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.pineHide = 2; bag.starCall = 1;
  const mg = store.usePineHide(a.id);
  assert.deepEqual([mg.game, mg.bonus, bag.pineHide], ['leaf', true, 1]);
  assert.throws(() => store.usePineHide(a.id), /先把還沒玩完/);
  const bal = store.getStarBalance(a.id);
  assert.equal(store.finishMinigame(a.id, 11).stars, 6);
  assert.equal(store.getStarBalance(a.id), bal + 6);
  assert.throws(() => store.usePineHide(a.id), /每天只能用 1 個/);
  assert.equal(store.useStarCall(a.id).game, undefined, '同一天還可以用星星呼喚（抓住星星）');
});

test('泡泡網、熔岩跳鞋（2026-12-02）：馬上玩一局撈魚／熔岩跳跳路、每天各 1 個、互不影響；撈到的魚存進魚桶', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id), bag = p.bag;
  bag.bubbleNet = 2; bag.lavaShoes = 1;
  assert.deepEqual(p.belugaFeed, { stock: 0, count: 0 });
  const mg = store.useExtraGame(a.id, 'bubbleNet');
  assert.deepEqual([mg.game, mg.bonus, bag.bubbleNet], ['fish', true, 1]);
  assert.throws(() => store.useExtraGame(a.id, 'lavaShoes'), /先把還沒玩完/);
  store.finishMinigame(a.id, 7);
  assert.equal(p.belugaFeed.stock, 7, '撈到的魚存進魚桶');
  assert.throws(() => store.useExtraGame(a.id, 'bubbleNet'), /每天只能用 1 個/);
  const lv = store.useExtraGame(a.id, 'lavaShoes');
  assert.deepEqual([lv.game, bag.lavaShoes], ['lava', 0]);
  store.finishLava(a.id, 'easyClear');
  assert.throws(() => store.useExtraGame(a.id, 'lavaShoes'), /背包裡沒有熔岩跳鞋/);
  assert.throws(() => store.useExtraGame(a.id, 'magicDice'), /沒有這個道具/);
});

test('小遊戲道具補齊（2026-12-25）：6 個新道具要解鎖才能買、才能用；馬上玩一局對的遊戲、每天各 1 個；神祕寶箱只開出用得到的，合計權重不變', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id), bag = p.bag;
  G.TREASURES.push({ id: 'trainTicket', name: '隧道快車車票', price: 50 });   // 測試環境火島沒開放，補回商店
  try {
    const list = [['railLever', 'rail', 'rail', '金島第 30 格'], ['gemPouch', 'gem', 'gemsort', '金島第 48 格'], ['birdWhistle', 'woodpecker', 'woodpecker', '木島第 20 格'],
      ['chorusBaton', 'chorus', 'chorus', '木島第 50 格'], ['woodKit', 'treehouse', 'treehouse', '木島第 59 格'], ['trainTicket', 'tunnel', '', '火島第 80 格']];
    for (const [id, game, story, where] of list) {
      const chk = store.canBuyTreasure(a.id, id);
      assert.deepEqual([chk.ok, chk.locked, chk.reason], [false, true, '完成' + where + '後才能買'], id);
      assert.throws(() => store.buyTreasure(a.id, id), /後才能買/);
      bag[id] = 2;
      assert.throws(() => store.useExtraGame(a.id, id), /後才能使用/);
      assert.equal(bag[id], 2, '沒解鎖不會用掉');
      assert.equal(store.gameItemReady(a.id, id), false);
      if (story) p.story[story] = '2026-11-01'; else p.tunnelUnlocked = '2026-11-01';
      assert.notEqual(store.canBuyTreasure(a.id, id).locked, true);
      const mg = store.useExtraGame(a.id, id);
      assert.deepEqual([mg.game, mg.bonus, bag[id], store.getMinigamesToday(a.id).length], [game, true, 1, 0], id + '：額外一局，不占每天 1 次');
      if (game === 'tunnel') store.finishTunnel(a.id, { mode: 'challenge', stars: 2 });
      else if (G.GOLD_GAMES[game]) store.finishGoldGame(a.id, game, { mode: 'challenge', levels: 3 });
      else store.finishWoodGame(a.id, game, { mode: 'challenge', levels: 3, scores: [80, 80, 80] });
      assert.throws(() => store.useExtraGame(a.id, id), /每天只能用 1 個/);
    }
    // 神祕寶箱：什麼都沒解鎖的孩子開不出要解鎖的；其他寶物的機率和用得到幾個無關
    const b = store.addChild({ name: '小測' });
    const roll = (kid, n) => { const c = {}, pl = store.getPlayer(kid); for (let i = 0; i < n; i++) { store.random = () => (i + 0.5) / n; pl.bag.giftMysteryChest = 1; const k = store.openChest(kid, 'giftMysteryChest').item; c[k] = (c[k] || 0) + 1; } return c; };
    const cb = roll(b.id, 2000), ca = roll(a.id, 2000);
    list.forEach(([id]) => assert.ok(!cb[id], '沒解鎖不開出 ' + id));
    ['railLever', 'gemPouch', 'birdWhistle', 'chorusBaton', 'woodKit'].forEach((id) => assert.ok(ca[id] > 0, '解鎖後會開出 ' + id));
    assert.ok(!ca.lemoBasket && !ca.airplane && !cb.lemoBasket);
    ['skates', 'magicDice', 'luckyMedal', 'shield', 'wings', 'door'].forEach((k) => assert.ok(Math.abs(ca[k] - cb[k]) <= 2, k + ' 的機率不變：' + ca[k] + ' / ' + cb[k]));
    // 舊存檔補 0
    const old = migrate({ children: [{ id: 'c', name: 'B' }], adventure: { players: { c: { bag: { skates: 1 } } } } });
    assert.deepEqual(list.map(([id]) => old.adventure.players.c.bag[id]), [0, 0, 0, 0, 0, 0]);
  } finally { G.TREASURES.pop(); }
});

test('餵小白鯨（2026-12-02）：水島、當過朋友才能餵；每天 1 次、一次 5 條；每餵 10 次送一般寶箱；魚桶最多 99 條、存檔保留', () => {
  const { store, a, storage } = p3Store();
  const p = store.getPlayer(a.id);
  p.belugaFeed.stock = 12;
  assert.throws(() => store.feedBeluga(a.id), /要先在水島/);
  p.island = 'water'; p.story.feed = '2026-11-19';
  assert.equal(store.belugaFeedState(a.id).can, true);
  let r = store.feedBeluga(a.id);
  assert.deepEqual([r.fish, r.count, r.stock, r.gift], [5, 1, 7, false]);
  assert.throws(() => store.feedBeluga(a.id), /今天吃飽了/);
  assert.equal(store.belugaFeedState(a.id).fedToday, true);
  p.belugaFeed.date = '2000-01-01'; p.belugaFeed.stock = 3; p.belugaFeed.count = 9;
  const chest = p.bag.chest;
  r = store.feedBeluga(a.id);
  assert.deepEqual([r.fish, r.count, r.stock, r.gift, p.bag.chest], [3, 10, 0, true, chest + 1], '魚不夠就餵剩下的；第 10 次送寶箱');
  p.belugaFeed.date = '2000-01-01';
  assert.throws(() => store.feedBeluga(a.id), /魚桶是空的/);
  p.belugaFeed.stock = 500; store.save();
  const back = migrate(JSON.parse(storage.getItem(STORAGE_KEY)));
  const bf = Object.values(back.adventure.players)[0].belugaFeed;
  assert.deepEqual([bf.stock, bf.count], [99, 10]);
});

test('神祕寶箱（2026-12-02）：還沒開放的島，它的小遊戲道具不會開出', () => {
  const { store, a } = p3Store();
  store.getPlayer(a.id).bag.giftMysteryChest = 1;
  const pool = G.MYSTERY_POOL.filter(x => x.id !== 'airplane' && !x.island);
  const total = pool.reduce((s, x) => s + x.weight, 0);
  let acc = 0; const idx = pool.findIndex(x => x.id === 'pineHide');
  for (let i = 0; i < idx; i++) acc += pool[i].weight;
  store.random = () => (acc + 1) / total;
  assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'pineHide');
});

test('成就「松果躲貓貓」「怎麼都是松鼠」：落葉找松果單局找到 10 顆以上／翻到 5 隻松鼠；只算小遊戲；抓住星星不算；存檔與封存結轉保留', () => {
  const { store, a, storage } = p3Store();
  const bag = store.getPlayer(a.id).bag;
  bag.pineHide = 2; bag.starCall = 1;
  store.useStarCall(a.id); store.finishMinigame(a.id, 30);       // 抓住星星 30 顆：不算松果
  let got = store.checkAchievements(a.id).map(x => x.id);
  assert.ok(!got.includes('pine10') && !got.includes('squirrel5'));
  store.usePineHide(a.id); store.finishMinigame(a.id, 9, 4);      // 9 顆松果、4 隻松鼠：都還差一點
  got = store.checkAchievements(a.id).map(x => x.id);
  assert.ok(!got.includes('pine10') && !got.includes('squirrel5'), '單局 9 顆、4 隻還不算');
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  const done = s2.data.adventure.minigames.filter(m => m.game === 'leaf');
  assert.equal(done[0].squirrels, 4, '翻到的松鼠數存檔保留');
  store.data.adventure.bonusQuota.push({ childId: a.id, date: store.today(), rolls: 0, games: 1 });
  store.data.adventure.itemLog.forEach(x => { if (x.item === 'pineHide') x.limitReset = true; });   // 測試用：同一天再玩一局
  store.usePineHide(a.id); store.finishMinigame(a.id, 10, 5);
  got = store.checkAchievements(a.id).map(x => x.id);
  assert.ok(got.includes('pine10') && got.includes('squirrel5'), '單局 10 顆、5 隻：兩個成就');
  const ach = G.ACHIEVEMENTS.filter(x => x.id === 'pine10' || x.id === 'squirrel5').map(x => [x.cat, x.name]);
  assert.deepEqual(ach, [['collect', '松果躲貓貓'], ['collect', '怎麼都是松鼠']]);
});

test('神祕寶箱（次數用完轉換）：跨天也最多留 2 個沒撿的，撿走才能再轉；位置在這座島前方還沒走到的格子隨機（不限 2～8 格）', () => {
  const { store, a, setDate } = p3Store();
  for (let i = 0; i < 2; i++) assert.ok(store._addMapChest(a.id, 'overflow'));
  setDate('2026-11-07T10:00:00');
  assert.equal(store._addMapChest(a.id, 'overflow'), null, '隔天：還有 2 個沒撿，不再轉');
  assert.ok(store._addMapChest(a.id, 'milestone'), '里程碑寶箱不受這個限制');
  store.setPlayerTile(a.id, 10);
  store.random = () => 0.999;                                  // 最遠：終點前一格
  store.placeMapChests(a.id);
  const ns = store.getMapChests(a.id).map(c => c.n);
  const last = store.getBoard(a.id).tiles.length - 2;
  assert.ok(ns.every(n => n >= 12 && n <= last), '都在前方還沒走到的格子、不放終點');
  assert.equal(new Set(ns).size, ns.length, '不同格');
  assert.ok(ns.includes(last) && ns.some(n => n > 18), '可能放得很遠（不限前方 2～8 格）');
  // 撿走一個 overflow 寶箱後才能再轉
  const one = store.data.adventure.mapChests.find(c => c.source === 'overflow');
  store._collectAt(a.id, [one.n]);
  assert.ok(store._addMapChest(a.id, 'overflow'), '撿走一個後可以再轉');
});

// ---------- 2026-11-09：能量星星在現實生活的用途 ----------
test('加分時另外給能量星星：馬上入帳、只限加分、上限 20；撤銷收回；已經花掉就不能撤銷', () => {
  const { store, a } = p3Store();
  const bal0 = store.getStarBalance(a.id);
  const it = store.addItem({ kind: 'bonus', name: '主動整理', points: 5 });
  const pen = store.addItem({ kind: 'penalty', name: '亂丟', points: -3 });
  const rec = store.recordItem(a.id, it.id, undefined, 3);
  assert.deepEqual([rec.stars, rec.starsPaid], [3, true]);
  assert.equal(store.getStarBalance(a.id), bal0 + 3, '馬上入帳');
  assert.equal(store.recordItem(a.id, pen.id, undefined, 5).stars, 0, '扣分不能給星星');
  store.undoLast(a.id);                                        // 撤銷扣分
  store.undoLast(a.id);                                        // 撤銷加分 → 收回 3 顆
  assert.equal(store.getStarBalance(a.id), bal0);
  assert.equal(store.recordItem(a.id, it.id, undefined, 99).stars, 20, '最多 20 顆');
  store.data.adventure.ledger.push({ id: 'spend', childId: a.id, date: store.today(), delta: -(bal0 + 15), reason: '花掉', ts: 1 });   // 測試用：星星花到剩 5
  assert.throws(() => store.undoLast(a.id), /已經用掉了，不能撤銷/);
  assert.equal(store.getRecords(a.id)[0].stars, 20, '不能撤銷時紀錄保留');
  const r2 = store.recordItem(a.id, it.id, undefined, 2);
  store.deleteRecord(r2.id);
  assert.equal(store.getStarBalance(a.id), 5, '刪除紀錄也收回');
});

test('冒險每日上限：全部孩子共用、0～10、要家長密碼；擲骰、小遊戲、前進道具、傳送門、神奇骰子、星星呼喚、松果躲躲都照設定', () => {
  const { store, a, push } = p3Store();
  assert.deepEqual(store.getLimits(), { dice: 3, minigame: 1, move: 5, door: 1, magic: 1, starCall: 1, pineHide: 1, bubbleNet: 1, lavaShoes: 1, lemoBasket: 1, railLever: 1, gemPouch: 1, birdWhistle: 1, chorusBaton: 1, woodKit: 1, trainTicket: 1, beluga: 3, sub: 1, shoes: 1, remote: 1, droneRide: 2 }, '預設＝原本的規則（魔法鞋 2026-11-25 新增；遙控器 2026-12-03）');
  assert.throws(() => store.setLimits({ dice: 5 }), /家長密碼/);
  store.allowPinReset();
  assert.equal(store.setLimits({ dice: 99, minigame: -3 }).dice, 10, '最多 10');
  assert.equal(store.getLimits().minigame, 0, '最少 0');
  store.setLimits({ dice: 1, minigame: 2, magic: 2, starCall: 0 });
  const bag = store.getPlayer(a.id).bag;
  bag.d6 = 5; bag.magicDice = 3; bag.starCall = 1;
  assert.equal(store.getRollsLeft(a.id), 1);
  push(face(1)); store.rollDice(a.id, 'd6');
  assert.throws(() => store.rollDice(a.id, 'd6'), /今天已經擲了 1 次/);
  push(face(1)); store.rollDice(a.id, 'magic'); push(face(1)); store.rollDice(a.id, 'magic');
  assert.throws(() => store.rollDice(a.id, 'magic'), /每天最多用 2 顆/);
  store.data.adventure.minigames = [];                         // 測試用：清掉擲骰途中停到的小遊戲
  assert.throws(() => store.useStarCall(a.id), /每天只能用 0 個/);
  // 小遊戲每天 2 次：第 2 次停到小遊戲格還能玩，第 3 次才轉成神祕寶箱
  store.data.adventure.rolls = []; store.setLimits({ dice: 10 });
  for (const [from, n] of [[4, 0], [14, 1], [21, 2]]) {
    store.setPlayerTile(a.id, from); push(face(3), 0.9);
    const ev = store.rollDice(a.id, 'd6').event;
    if (n < 2) { assert.ok(ev.minigame, '第 ' + (n + 1) + ' 次可以玩'); store.finishMinigame(a.id, 3); }
    else assert.ok(ev.minigameOverflow && /每天 2 次/.test(ev.text), '第 3 次轉成神祕寶箱');
  }
  store.setLimits({}, true);
  assert.equal(store.getLimits().dice, 3, '恢復預設');
});

test('能量星星兌換現實獎勵：扣星星不扣點數、星星不夠不能換、撤銷退回、預設「愛的飛高高／5 顆」只自動加一次', () => {
  const { store, a, storage } = p3Store();
  store.data = migrate(store.data); store.save();                // 舊存檔載入：自動補上預設的星星獎勵
  const fly = store.getRewards().find(r => r.currency === 'stars');
  assert.deepEqual([fly.name, fly.cost], ['愛的飛高高', 5], '預設星星獎勵');
  const total = store.getTotal(a.id), bal = store.getStarBalance(a.id);
  const rec = store.redeemReward(a.id, fly.id);
  assert.deepEqual([rec.points, rec.starCost], [0, 5]);
  assert.equal(store.getStarBalance(a.id), bal - 5);
  assert.equal(store.getTotal(a.id), total, '生活點數不變');
  store.undoLast(a.id);
  assert.equal(store.getStarBalance(a.id), bal, '撤銷退回星星');
  const big = store.addReward({ name: '去遊樂園', cost: 999, currency: 'stars' });
  assert.throws(() => store.redeemReward(a.id, big.id), /能量星星不足/);
  // 刪掉預設獎勵後重新開啟：不會再自動加回來
  store.deleteReward(fly.id);
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.ok(!s2.getRewards().some(r => r.name === '愛的飛高高'));
  // 舊存檔（沒有 flags）：自動加一次
  const d = migrate({ children: [{ id: 'c', name: 'B' }], rewards: [{ id: 'r1', name: '看卡通', cost: 30 }] });
  assert.deepEqual(d.rewards.map(r => [r.name, r.currency]), [['看卡通', 'points'], ['愛的飛高高', 'stars']]);
  assert.equal(migrate(d).rewards.length, 2, '再載入不會重複加');
});

test('神祕寶箱：呼叫專機要等飛行學院訓練三完成才開出（2026-12-15）', () => {
  const { store, a } = tsStore();
  store.getPlayer(a.id).bag.giftMysteryChest = 3;
  store.random = () => 0.999;
  assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'door', '只有金島：最後一項是傳送門');
  G.registerBoard('wood', fakeWood());
  try {
    assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'door', '訓練三還沒完成：不開出呼叫專機');
    assert.equal(store.getPlayer(a.id).bag.airplane, 0);
    store.getPlayer(a.id).story.flight3 = '2026-12-01';
    assert.equal(store.openChest(a.id, 'giftMysteryChest').item, 'airplane', '訓練三完成：最後一項是呼叫專機');
    assert.equal(store.getPlayer(a.id).bag.airplane, 1);
  } finally { delete G.BOARDS.wood; }
});

test('新手上手旗標：新安裝要看導覽；舊存檔（已有孩子）視為看過；setFlag 只接受已知旗標', () => {
  const fresh = migrate({ children: [] });
  assert.equal(fresh.flags.tourSeen, false); assert.equal(fresh.flags.tipsDone, false);
  const old = migrate({ children: [{ id: 'c1', name: 'A' }], flags: { starRewardSeeded: true } });
  assert.equal(old.flags.tourSeen, true, '舊存檔不跳導覽'); assert.equal(old.flags.tipsDone, true, '舊存檔不顯示新手任務'); assert.equal(old.flags.rulesSeen, true);
  assert.equal(fresh.flags.rulesSeen, false);
  const kept = migrate({ children: [{ id: 'c1', name: 'A' }], flags: { starRewardSeeded: true, tourSeen: false, tipsDone: false } });
  assert.equal(kept.flags.tourSeen, false, '已存的旗標照舊保留');
  const { store } = tsStore();
  store.setFlag('tipsDone', true);
  assert.equal(store.data.flags.tipsDone, true);
  assert.throws(() => store.setFlag('parentPin', true), /不明的旗標/);
});

test('資安：孩子代表色只接受 #色碼（備份檔不能在樣式裡塞東西）', () => {
  const d = migrate({ children: [{ id: 'c1', name: 'A', color: 'red;background:url(https://example.com/x)' }, { id: 'c2', name: 'B', color: '#A1b2C3' }] });
  assert.equal(d.children[0].color, '#ffd166');
  assert.equal(d.children[1].color, '#A1b2C3');
  const { store } = tsStore();
  assert.equal(store.addChild({ name: 'C', color: 'url(x)' }).color, '#ffd166');
});

test('木島正式地圖：已開放（2026-11-13）、101 格、格子類型沿用金島；通關記在 islandClears.wood', () => {
  assert.equal(G.WOOD_OPEN, true, '家長決定開放木島');
  assert.equal(WOOD_AT_LOAD, true, '載入時木島就在島嶼清單裡');
  const w = G.buildWood(), g = G.buildGold();
  assert.equal(w.tiles.length, 101);
  assert.deepEqual(w.tiles.map(t => t.n), Array.from({ length: 101 }, (_, i) => i));
  assert.equal(w.tiles[0].type, 'start'); assert.equal(w.tiles[100].type, 'end');
  for (let n = 1; n <= 100; n++) assert.equal(w.tiles[n].type, g.tiles[n].type, '第 ' + n + ' 格類型和金島相同');
  assert.equal(new Set(w.tiles.map(t => t.id)).size, 101);
  for (const t of w.tiles) { const r = w.regions.find(x => x.id === t.regionId); assert.ok(t.gy >= r.stripY && t.gy < r.stripY + 1350, '第 ' + t.n + ' 格在所屬區域內'); if (t.n) assert.ok(t.n >= r.from && t.n <= r.to); }
  assert.deepEqual(Object.keys(w.guideSpots), ['8', '20', '40', '50', '59', '65', '92'], '劇情格都有小精靈站位（2026-12-19 加第 20 格啄木鳥、第 50 格合唱團、第 59 格樹屋）');
  G.registerBoard('wood', w);
  try {
    assert.equal(G.nextIsland('gold'), 'wood', '金島通關後下一座是木島');
    assert.equal(G.nextIsland('wood'), 'gold', '水島還沒做：木島通關後回到金島');
    assert.equal(G.minigameOf('gold', () => 0), 'stars', '木島開放後金島小遊戲只有抓住星星');
    const { store, a } = tsStore();
    const p = store.getPlayer(a.id);
    store.recordItem(a.id, store.addItem({ kind: 'bonus', name: 'x', points: 50 }).id); store.settleToday(a.id);
    p.island = 'wood'; p.bag.d6 = 2; store.setPlayerTile(a.id, 97);
    store.random = () => 0.99;
    const r = store.rollDice(a.id, 'd6');
    assert.equal(r.event.type, 'end');
    assert.deepEqual([r.event.clear.island, r.event.clear.first, r.event.clear.count], ['wood', true, 1]);
    assert.equal(store.getPlayer(a.id).islandClears.wood, 1, '水島用這個欄位判斷木島已通關');
    assert.equal(store.getPlayer(a.id).bag.giftMysteryChest, 1);
    assert.equal(store.getPlayer(a.id).goldClears, 0, '不影響金島通關次數');
    assert.ok(store.checkAchievements(a.id).some(x => x.id === 'woodClear1'), '解鎖成就「木島通關」');
    assert.ok(!store.getAchievements(a.id).find(x => x.id === 'goldClear1').done);
  } finally { delete G.BOARDS.wood; }
});

test('傳送門不能跳過還沒完成的任務格：最遠到前方第一個未完成的任務格；傳到那一格可以；任務完成後就能往前', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.bag.door = 5; store.data.settings.limits.door = 5;
  store.setPlayerTile(a.id, 2);
  assert.deepEqual([store.doorLimit(a.id).tile, store.doorLimit(a.id).id], [5, 'ore'], '金島前方第一個未完成的任務在第 5 格');
  assert.throws(() => store.useDoor(a.id, 20), /第 5 格的任務「礦工求助」還沒完成，傳送門最遠只能到第 5 格/);
  assert.equal(p.bag.door, 5, '被擋下時不扣道具');
  assert.equal(store.useDoor(a.id, 5).path[0], 5, '剛好傳到任務格可以（會觸發任務）');
  store.completeStory(a.id, 'ore');
  assert.throws(() => store.useDoor(a.id, 40), /第 30 格的任務「礦車轉軌道」還沒完成/, '下一個限制是第 30 格');
  assert.equal(store.useDoor(a.id, 20).path[0], 20, '任務格之前的格子都可以');
  store.completeStory(a.id, 'rail');
  assert.throws(() => store.useDoor(a.id, 50), /第 48 格的任務「分類寶石」還沒完成/, '2026-12-19 新增：第 48 格分類寶石');
  store.completeStory(a.id, 'gemsort');
  assert.throws(() => store.useDoor(a.id, 60), /第 53 格的任務「齒輪小屋」還沒完成/, '2026-11-19 新增：第 53 格齒輪小屋');
  store.completeStory(a.id, 'meal'); store.completeStory(a.id, 'tower');
  assert.equal(store.doorLimit(a.id), null, '任務都完成：沒有限制');
  assert.equal(store.useDoor(a.id, 95).path[0], 95);
  assert.equal(store.useDoor(a.id, 10).path[0], 10, '往回傳送不受限制');
});

test('金島 → 木島專機：通關金島停在第 100 格才能搭；不算擲骰次數、不用道具；到木島起點、金島進度保存；木島不能搭', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  store.setPlayerTile(a.id, END);
  assert.equal(store.flightReady(a.id), null, '木島沒開放：沒有專機');
  G.registerBoard('wood', G.buildWood());
  try {
    store.setPlayerTile(a.id, END - 1);
    assert.equal(store.flightReady(a.id), null, '還沒到第 100 格');
    assert.throws(() => store.takeFlight(a.id), /沒有專機/);
    store.setPlayerTile(a.id, END); p.maxReached = END;
    assert.deepEqual(store.flightReady(a.id), { island: 'wood', name: '木島' });
    const rolls = store.getRollsLeft(a.id), bag = JSON.stringify(p.bag), uses = store.data.adventure.rolls.length;
    assert.deepEqual(store.takeFlight(a.id), { from: '金島', island: 'wood', name: '木島', way: 'flight' });
    assert.deepEqual([p.island, p.pos, p.tileId], ['wood', 0, 'wood-01-start']);
    assert.equal(p.islands.gold.maxReached, END, '金島進度保存');
    assert.deepEqual([store.getRollsLeft(a.id), JSON.stringify(p.bag), store.data.adventure.rolls.length], [rolls, bag, uses], '不算次數、不用道具');
    assert.equal(store.flightReady(a.id), null, '在木島沒有專機（木島通關後維持原本做法）');
    assert.throws(() => store.takeFlight(a.id), /沒有專機/);
  } finally { delete G.BOARDS.wood; }
});

test('拿掉整座島重置（2026-12-15 五島全通第 1 批）：回到起點不會再問；舊存檔的詢問清掉；answerStoryReset 仍可把任務恢復成沒做過', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  assert.equal(store.storyResetOffer(a.id), null, '平常不問');
  store.completeStory(a.id, 'ore'); store.completeStory(a.id, 'tower'); p.towerIntro = true;
  store.setPlayerTile(a.id, END); p.maxReached = END;
  store._startNext(a.id);   // 只有金島：回起點開始新的一輪
  assert.deepEqual([p.pos, store.storyResetOffer(a.id), p.storyAsk], [0, null, null], '回到起點不會再問');
  assert.ok(p.story.ore && p.story.tower, '任務維持已完成');
  assert.equal(store.completeStory(a.id, 'ore'), false, '已完成的不會再給星星');
  p.storyAsk = 'gold';
  assert.equal(store.getPlayer(a.id).storyAsk, null, '舊存檔的詢問清掉（getPlayer）');
  const d = store.data; d.adventure.players[a.id].storyAsk = 'gold';
  assert.equal(migrate(JSON.parse(JSON.stringify(d))).adventure.players[a.id].storyAsk, null, '舊存檔的詢問清掉（migrate）');
  const stars = store.getStarBalance(a.id);
  assert.equal(store.answerStoryReset(a.id, true), true);
  assert.deepEqual([p.story.ore, p.story.tower, p.maxReached, p.towerIntro, p.storyAsk], [undefined, undefined, 0, false, null], '任務清空、能源塔回到沒電');
  assert.equal(store.completeStory(a.id, 'ore'), true, '重置後再完成：再給星星');
  assert.equal(store.getStarBalance(a.id), stars + G.STORY_STARS);
});

test('換島不受任務影響：不管任務有沒有做、有沒有重置，第 100 格都能金島→木島→金島一直走下去', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  G.registerBoard('wood', G.buildWood());
  try {
    const lap = (label) => {
      // 金島第 100 格：阿翔的飛行者
      store.setPlayerTile(a.id, END); if (p.maxReached < END) p.maxReached = END;
      assert.deepEqual(store.flightReady(a.id), { island: 'wood', name: '木島' }, label + '：金島終點可以搭飛行者');
      store.takeFlight(a.id);
      assert.deepEqual([p.island, p.pos], ['wood', 0], label + '：到木島起點');
      // 木島第 100 格：下一次擲骰回金島
      store.setPlayerTile(a.id, END); store.data.adventure.rolls = []; p.bag.d6 = 3; store.random = () => 0.1;
      const back = store.rollDice(a.id, 'd6');
      assert.equal(back.travel.island, 'gold', label + '：木島終點擲骰回金島');
      assert.equal(p.island, 'gold');
    };
    lap('任務都沒做');
    assert.equal(store.storyResetOffer(a.id), null, '沒做過任務不會問');
    G.storiesOf('gold').concat(G.storiesOf('wood')).forEach((k) => store.completeStory(a.id, k));
    lap('任務都做完');
    // 回到金島：還沒回答詢問也不影響資料（畫面會先問）；選重置
    store.setPlayerTile(a.id, 0); p.storyAsk = 'gold';
    assert.equal(store.answerStoryReset(a.id, true), true);
    lap('金島重置後任務沒重做');
    store.setPlayerTile(a.id, 0); p.storyAsk = 'gold';
    store.answerStoryReset(a.id, false);
    lap('選不重置');
    // 人在木島走到終點：照樣能回金島（不會再問重置）
    store.setPlayerTile(a.id, END); store.takeFlight(a.id);
    assert.equal(store.storyResetOffer(a.id), null);
    store.setPlayerTile(a.id, END); store.data.adventure.rolls = []; p.bag.d6 = 3; store.random = () => 0.1;
    assert.equal(store.rollDice(a.id, 'd6').travel.island, 'gold', '木島終點擲骰回金島');
  } finally { delete G.BOARDS.wood; }
});

// ---------- 水島（2026-11-17）：預設還沒開放，測試裡自己 registerBoard，用完再刪 ----------
function waterStore(island = 'water', pos = 0) {
  const ctx = p3Store();
  G.registerBoard('water', G.buildWater());
  const p = ctx.store.getPlayer(ctx.a.id);
  p.island = island; ctx.store.setPlayerTile(ctx.a.id, pos);
  p.bag.d6 = 20; p.bag.d12 = 5;
  ctx.store.data.adventure.rolls = [];
  return Object.assign(ctx, { p, roll: (n) => { ctx.store.data.adventure.rolls = []; ctx.store.random = () => face(n); return ctx.store.rollDice(ctx.a.id, 'd6'); } });
}
const doneUpTo = (p, ids) => ids.forEach((k) => { p.story[k] = '2026-11-06'; });

test('水島地圖：101 格、4 個場景 25／34／24／18、格子類型照計畫、6 個必要關卡', () => {
  const B = G.buildWater();
  assert.equal(B.tiles.length, 101);
  assert.ok(B.scenes);
  assert.deepEqual(B.regions.map((r) => B.tiles.filter((t) => t.regionId === r.id).length), [25, 34, 24, 18]);
  const cnt = (ty) => B.tiles.filter((t) => t.type === ty).length;
  assert.deepEqual([cnt('chest'), cnt('chance'), cnt('fate'), cnt('minigame'), cnt('end'), cnt('start')], [10, 12, 7, 8, 1, 1]);
  assert.deepEqual(G.storiesOf('water').map((k) => G.STORIES[k].tile), [8, 16, 34, 48, 56, 100]);
  G.storiesOf('water').forEach((k) => { const t = G.STORIES[k].tile; if (t < 100) assert.equal(B.tiles[t].type, 'normal', '關卡格底層是一般格'); });
  assert.deepEqual([B.tiles[49].type, B.tiles[0].id, B.tiles[100].id], ['normal', 'water-01-start', 'water-04-100']);
  assert.ok(!G.BOARDS.water, '測試裡用 __cgpWaterClosed 關掉');
  assert.equal(G.WATER_OPEN, true, '2026-11-19 正式開放');
});

test('水島關卡：走到就停、剩下步數作廢；完成前不能前進（骰子、小白鯨、潛水艇都一樣）', () => {
  const { store, a, p, roll } = waterStore('water', 6);
  try {
    const r = roll(6);
    assert.deepEqual([r.path, p.pos], [[7, 8], 8], '6 點只走到第 8 格就停');
    assert.equal(r.event.type, 'normal', '關卡格本身沒有停格事件');
    assert.equal(store.waterTaskHere(a.id), 'memo');
    assert.throws(() => roll(3), /先完成「神祕藏寶圖」/);
    store.completeStory(a.id, 'memo');
    assert.equal(store.waterTaskHere(a.id), null);
    assert.deepEqual(roll(3).path, [9, 10, 11], '完成後照常前進');
    // 其他前進方式（機會卡前進、小白鯨）共用同一段前進程式，也會停在關卡
    store.setPlayerTile(a.id, 15);
    assert.deepEqual(store._advance(a.id, 5), [16], '從 15 前進 5：停在第 16 格漁夫關卡');
  } finally { delete G.BOARDS.water; }
});

test('從木島進水島：那一擲從水島起點走，經過第 4 格、超過 8 停在第 8 格；水島不能用溜冰鞋、飛行翼、傳送門', () => {
  const ctx = p3Store();
  G.registerBoard('wood', G.buildWood()); G.registerBoard('water', G.buildWater());
  try {
    const { store, a } = ctx, p = store.getPlayer(a.id);
    p.island = 'wood'; store.setPlayerTile(a.id, END); p.bag.d12 = 2; p.bag.skates = 1; p.bag.wings = 1; p.bag.door = 1;
    store.random = () => face(12, 12);
    const r = store.rollDice(a.id, 'd12');
    assert.deepEqual([r.travel.island, p.island, r.path], ['water', 'water', [1, 2, 3, 4, 5, 6, 7, 8]]);
    store.completeStory(a.id, 'memo');
    assert.throws(() => store.useSkates(a.id), /在水裡不能用溜冰鞋/);
    assert.throws(() => store.useWings(a.id), /在水裡不能用飛行翼/);
    assert.throws(() => store.useDoor(a.id, 10), /在水裡不能用傳送門/);
    assert.deepEqual([p.bag.skates, p.bag.wings, p.bag.door], [1, 1, 1], '道具沒有被扣');
  } finally { delete G.BOARDS.wood; delete G.BOARDS.water; }
});

test('鯊魚關卡：免費 12 面骰 11／12 才過、可無限重擲、不算擲骰次數；過關只到第 49 格；防護罩過關補 10 星', () => {
  const { store, a, p, roll } = waterStore('water', 45);
  try {
    doneUpTo(p, ['memo', 'potion', 'feed']);
    const r = roll(6);
    assert.deepEqual([r.path, p.pos], [[46, 47, 48], 48], '45 擲 6：停在 48，剩下 3 步作廢');
    const rolls = store.data.adventure.rolls.length, d12 = p.bag.d12, stars = store.getStarBalance(a.id);
    store.random = () => face(10, 12);
    assert.deepEqual([store.sharkTry(a.id).pass, p.pos], [false, 48], '10 點沒過');
    store.random = () => face(11, 12);
    const ok = store.sharkTry(a.id);
    assert.deepEqual([ok.pass, ok.value, p.pos, !!p.story.shark], [true, 11, 49, true], '11 點過關，只移到第 49 格');
    assert.deepEqual([store.data.adventure.rolls.length, p.bag.d12], [rolls, d12], '不算擲骰次數、不用背包骰子');
    assert.equal(store.getStarBalance(a.id), stars + G.STORY_STARS, '過關 ⭐3');
    assert.throws(() => store.sharkTry(a.id), /不在鯊魚關卡/);
    // 防護罩途徑
    delete p.story.shark; store.setPlayerTile(a.id, 48); p.bag.shield = 0;
    assert.throws(() => store.sharkShield(a.id), /沒有防護罩/);
    p.bag.shield = 1; const s0 = store.getStarBalance(a.id);
    const sh = store.sharkShield(a.id);
    assert.deepEqual([sh.pass, p.pos, p.bag.shield], [true, 49, 0]);
    assert.equal(store.getStarBalance(a.id), s0 + G.SHARK_SHIELD_STARS + G.STORY_STARS, '補 10 星＋關卡 ⭐3');
    // 花 ⭐5 途徑（沒有回補）
    delete p.story.shark; store.setPlayerTile(a.id, 48);
    const s1 = store.getStarBalance(a.id);
    const pay = store.sharkPay(a.id);
    assert.deepEqual([pay.pass, p.pos], [true, 49]);
    assert.equal(store.getStarBalance(a.id), s1 - G.SHARK_PAY_STARS + G.STORY_STARS, '花 5 星＋關卡 ⭐3');
  } finally { delete G.BOARDS.water; }
});

test('小白鯨載著前進：餵過才有、1～6 步、不用骰子不算擲骰、每天 3 次隔天恢復、遇到關卡一樣停', () => {
  const { store, a, p, setDate, big } = waterStore('water', 34);
  try {
    doneUpTo(p, ['memo', 'potion']);
    assert.equal(store.belugaRidesLeft(a.id), 0);
    assert.throws(() => store.belugaRide(a.id), /要先和小白鯨當朋友/);
    store.completeStory(a.id, 'feed');
    assert.equal(store.belugaRidesLeft(a.id), 3);
    const d6 = p.bag.d6, used = store.getRollsToday(a.id);
    store.random = () => face(2);
    const r = store.belugaRide(a.id);
    assert.deepEqual([r.die, r.value, p.pos, r.ridesLeft], ['beluga', 2, 36, 2]);
    assert.deepEqual([p.bag.d6, store.getRollsToday(a.id)], [d6, used], '不用骰子、不算擲骰');
    store.random = () => face(6);
    assert.deepEqual(store.belugaRide(a.id).path, [37, 38, 39, 40, 41, 42]);
    assert.deepEqual(store.belugaRide(a.id).path, [43, 44, 45, 46, 47, 48], '遇到鯊魚關卡也停');
    assert.throws(() => store.belugaRide(a.id), /先完成「大鯊魚攔路」|游累了/);
    doneUpTo(p, ['shark']);
    assert.throws(() => store.belugaRide(a.id), /游累了/);
    setDate('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.belugaRidesLeft(a.id), 3, '隔天恢復');
  } finally { delete G.BOARDS.water; }
});

test('潛水艇：只在水島第 25 格以後、到 25～99、不能跳過未完成關卡、每天 1 次；持有上限 3', () => {
  const { store, a, p } = waterStore('water', 20);
  try {
    doneUpTo(p, ['memo', 'potion', 'feed', 'shark']);
    p.bag.submarine = 2;
    assert.throws(() => store.useSubmarine(a.id, 30), /第 25 格以後/);
    store.setPlayerTile(a.id, 30);
    assert.throws(() => store.useSubmarine(a.id, 60), /第 56 格的關卡還沒完成/);
    assert.throws(() => store.useSubmarine(a.id, 100), /25～99/);
    const r = store.useSubmarine(a.id, 50);
    assert.deepEqual([r.die, p.pos, p.bag.submarine], ['submarine', 50, 1]);
    assert.throws(() => store.useSubmarine(a.id, 40), /每天只能用 1 次/);
    const sub = G.TREASURES.find((t) => t.id === 'submarine');
    assert.equal(sub, undefined, '水島還沒開放時商店不賣潛水艇');
  } finally { delete G.BOARDS.water; }
});

test('水島第 100 格：先幫萊莫找到小被被才通關；第一次 1 個神祕寶箱（2026-12-09 原 3 個）＋⭐3，之後 10 星；完成後下一擲回金島', () => {
  const { store, a, p, roll } = waterStore('water', 97);
  try {
    doneUpTo(p, ['memo', 'potion', 'feed', 'shark', 'lantern']);
    const r = roll(6);
    assert.deepEqual([p.pos, !!r.event.waterBoss, !!r.event.clear], [100, true, false], '到第 100 格還沒通關');
    assert.equal(p.islandClears.water || 0, 0);
    assert.throws(() => roll(3), /先完成「萊莫的小被被」/);
    const gift = p.bag.giftMysteryChest, stars = store.getStarBalance(a.id);
    const ev = store.finishWaterBoss(a.id);
    assert.deepEqual([ev.clear.first, ev.clear.island, ev.items.giftMysteryChest, p.bag.giftMysteryChest - gift, p.islandClears.water], [true, 'water', 1, 1, 1]);
    assert.equal(store.getStarBalance(a.id), stars + G.STORY_STARS);
    assert.throws(() => store.finishWaterBoss(a.id), /不在萊莫的家/);
    const t = roll(2);
    assert.equal(t.travel.island, 'gold', '水島之後（火島未做）回金島');
    // 第二輪：沒有重置任務 → 走到 100 直接通關 10 星
    p.island = 'water'; store.setPlayerTile(a.id, 97);
    const r1 = roll(6);
    assert.equal(r1.event.type, 'replay', '2026-12-16 逐格重玩：停在第 100 格先問要不要重玩小被被');
    store.skipReplay(a.id, 'blanket');
    const r2 = store.resumeMove(a.id);
    assert.deepEqual([!!r2.event.waterBoss, r2.event.clear.count, r2.event.stars], [false, 2, G.GOLD_CLEAR_STARS]);
  } finally { delete G.BOARDS.water; }
});

test('水島重置任務：6 關、魚桶、牛奶瓶、沿路對話重來（迎接紀錄保留）；存檔重開保留水島進度', () => {
  const { store, a, p, storage } = waterStore('water', 0);
  try {
    doneUpTo(p, ['memo', 'potion']);
    store.setWaterFlag(a.id, 'bucket', true); store.setWaterFlag(a.id, 'welcomed', true); store.setWaterFlag(a.id, 'bottle', true); store.setWaterFlag(a.id, 'folkMet', true);
    assert.equal(store.markWaterNote(a.id, 'n4'), true);
    assert.equal(store.markWaterNote(a.id, 'n4'), false, '看過不再播');
    assert.throws(() => store.setWaterFlag(a.id, 'hack', 1), /沒有這個水島紀錄/);
    const s2 = new Store({ storage, seed: false, now: () => new Date('2026-11-06T10:00:00') });
    assert.deepEqual(s2.getPlayer(a.id).water, { seen: { n4: true }, bucket: true, bottle: true, welcomed: true, rulesSeen: false, bossStage: 0, folkMet: true, fishCaught: 0 }, '存檔重開保留');
    p.storyAsk = 'water';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.deepEqual([p.story.memo, p.story.potion, p.water.bucket, p.water.welcomed, p.water.seen, p.water.folkMet], [undefined, undefined, undefined, true, undefined, undefined], '重置後火島居民那段會再完整演一次');
  } finally { delete G.BOARDS.water; }
});


test('水島卡片文字：海裡版本（效果不變）', () => {
  const T = G.CARD_TEXT.water;
  assert.match(T.cart, /海豚/); assert.match(T.ore, /珍珠貝/); assert.match(T.back, /鯊魚/);
  assert.equal(T.roadblocks.length, 4); assert.ok(T.roadblocks.every((r) => !/礦車|小花/.test(r)));
});

test('珊瑚灣撈魚趣：水島小遊戲一律撈魚；能量星星每 3 條 1 顆、最多 8（2026-11-25 原 15）、至少 1', () => {
  assert.equal(G.minigameOf('water', () => 0.9), 'fish');
  assert.deepEqual([0, 1, 3, 4, 7, 22, 24, 25, 99].map(G.fishStars), [1, 1, 1, 2, 3, 8, 8, 8, 8]);
  const { store, a, p } = waterStore('water', 6);
  try {
    doneUpTo(p, []);
    store.data.adventure.minigames.push({ id: 'm1', childId: a.id, date: store.today(), tile: 7, status: 'pending', game: 'fish', caught: 0, stars: 0, ts: 0 });
    const s0 = store.getStarBalance(a.id);
    const m = store.finishMinigame(a.id, 7);
    assert.deepEqual([m.caught, m.stars, store.getStarBalance(a.id) - s0], [7, 3, 3]);
  } finally { delete G.BOARDS.water; }
});

test('撈魚裝滿魚桶：分好幾局加總、最多 10 條、存檔；餵過就不用撈；不給星星', () => {
  const { store, a, p, storage } = waterStore('water', 34);
  try {
    doneUpTo(p, ['memo', 'potion']);
    p.story.feed = '2026-11-19'; assert.throws(() => store.addFeedFish(a.id, 3), /不需要撈魚/, '已經餵過就不用撈'); delete p.story.feed;
    store.setPlayerTile(a.id, 5);   // 漁夫給魚桶後就可以撈（不一定在第 34 格）
    const s0 = store.getStarBalance(a.id);
    assert.equal(store.addFeedFish(a.id, 4), 4);
    assert.equal(store.addFeedFish(a.id, 3), 7);
    const s2 = new Store({ storage, seed: false, now: () => new Date('2026-11-06T10:00:00') });
    assert.equal(s2.getPlayer(a.id).water.fishCaught, 7, '重新開啟保留進度');
    assert.equal(store.addFeedFish(a.id, 9), 10, '最多 10 條');
    assert.equal(store.getStarBalance(a.id), s0, '劇情撈魚不給能量星星');
  } finally { delete G.BOARDS.water; }
});

test('撈魚成就：撈魚不算「星星捕手」；封存結轉保留撈魚單局最佳', () => {
  const { store, a } = waterStore('water', 6);
  try {
    const catch5 = G.ACHIEVEMENTS.find((x) => x.id === 'catch5');
    store.data.adventure.minigames.push({ id: 'f1', childId: a.id, date: store.today(), tile: 7, status: 'done', game: 'fish', caught: 30, stars: 10, ts: 0 });
    assert.equal(catch5.check(store, a.id), false, '撈到 30 條魚不會變成星星捕手');
    store.data.adventure.minigames.push({ id: 's1', childId: a.id, date: store.today(), tile: 7, status: 'done', caught: 6, stars: 2, ts: 0 });
    assert.equal(catch5.check(store, a.id), true, '抓住星星 6 顆才算');
    store.data.adventure.minigames.push({ id: 'f0', childId: a.id, date: '2026-01-02', tile: 7, status: 'done', game: 'fish', caught: 91, stars: 15, ts: 0 });
    if (store.allowPinReset) store.allowPinReset();   // 測試：略過家長密碼
    store.archiveRecords('2026-02-01');
    assert.equal(store.data.carry[a.id].bestFish, 91, '封存後保留撈魚單局最佳 91 條');
  } finally { delete G.BOARDS.water; }
});

test('新手禮：第一次出發送 ⭐5；第一次在商店買 6 面骰再送 1 顆；各只送一次', () => {
  globalThis.__cgpNoStarter = false;
  try {
    const storage = memoryStorage();
    let t = new Date('2026-11-06T10:00:00').getTime();
    const store = new Store({ storage, seed: false, now: () => new Date(t) });
    const a = store.addChild({ name: 'A' }), it = store.addItem({ kind: 'bonus', name: 'b', points: 15 });
    store.recordItem(a.id, it.id);
    const x = store.settleToday(a.id);
    assert.deepEqual([x.stars, x.starterStars, store.getStarBalance(a.id)], [3, 5, 8], '15 分換 3 星＋新手禮 5 星');
    const b1 = store.buyItem(a.id, 'd6');
    assert.deepEqual([b1.starterBonus, store.getPlayer(a.id).bag.d6, store.getStarBalance(a.id)], [1, 2, 3], '買 1 顆送 1 顆');
    store.recordItem(a.id, it.id); store.recordItem(a.id, it.id);
    t = new Date('2026-11-07T10:00:00').getTime();
    store.recordItem(a.id, it.id);
    const y = store.settleToday(a.id);
    assert.equal(y.starterStars, undefined, '第二天不再送星星');
    const b2 = store.buyItem(a.id, 'd6');
    assert.deepEqual([b2.starterBonus, store.getPlayer(a.id).bag.d6], [undefined, 3], '第二次買不再送');
    const s2 = new Store({ storage, seed: false, now: () => new Date(t) });
    assert.deepEqual([s2.getPlayer(a.id).starterGift, s2.getPlayer(a.id).starterBuy], [true, true], '存檔保留');
  } finally { globalThis.__cgpNoStarter = true; }
});

test('冒險新手引導：進度存檔保留；不認得的值重置為空', () => {
  const storage = memoryStorage();
  const store = new Store({ storage, seed: false, now: () => new Date('2026-11-06T10:00:00') });
  const a = store.addChild({ name: 'A' });
  store.setTutorial(a.id, 'roll');
  const s2 = new Store({ storage, seed: false, now: () => new Date('2026-11-06T10:00:00') });
  assert.equal(s2.getPlayer(a.id).tutorial, 'roll');
  s2.getPlayer(a.id).tutorial = 'hack'; s2.save();
  const s3 = new Store({ storage, seed: false, now: () => new Date('2026-11-06T10:00:00') });
  assert.equal(s3.getPlayer(a.id).tutorial, '');
});

test('齒輪小屋（第 53 格）：題庫 6 種都完整；每局 5 題、30分鐘吃完只在第 5 題、屁股坐剛好 1 次、其他不連續重複；不算每日次數；舊存檔補預設值', () => {
  const { store, a, storage } = p3Store();
  assert.deepEqual(G.MEAL_RULES.map(r => r.label), ['30分鐘吃完', '眼睛看', '嘴巴吃', '用餐具', '屁股坐', '腳放地上']);
  G.MEAL_RULES.forEach(r => ['id', 'icon', 'cue', 'hint', 'after', 'ico', 'fixed'].forEach(k => assert.ok(r[k], r.id + ' 缺 ' + k)));
  assert.equal(G.STORIES.meal.tile, 53);
  assert.equal(G.BOARDS.gold.tiles[53].type, 'chest', '第 53 格底層的寶箱照常');
  let withTime = 0, repeats = 0; const sitPos = new Set();
  for (let i = 0; i < 2000; i++) {
    const ids = G.pickMealRounds(Math.random);
    assert.equal(ids.length, 5);
    ids.forEach(id => assert.ok(G.MEAL_RULES.some(r => r.id === id), id));
    assert.equal(ids.filter(x => x === 'sit').length, 1, '屁股坐剛好 1 次');
    assert.ok(ids.indexOf('time') < 0 || ids.indexOf('time') === 4, '30分鐘吃完只在第 5 題');
    assert.ok(ids.filter(x => x === 'time').length <= 1);
    for (let k = 1; k < 5; k++) assert.notEqual(ids[k], ids[k - 1], '不連續重複');
    if (ids[4] === 'time') withTime++;
    if (new Set(ids).size < 5) repeats++;
    sitPos.add(ids.indexOf('sit'));
  }
  assert.ok(withTime > 800 && withTime < 1200, '大約一半的局有 30分鐘吃完：' + withTime);
  assert.ok(repeats > 0, '可以重複出現');
  assert.deepEqual([...sitPos].sort(), [0, 1, 2, 3, 4], '屁股坐位置隨機');
  const p = store.getPlayer(a.id);
  assert.deepEqual(p.gearHouse, { plays: 0 });
  delete p.gearHouse; store.save();
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getPlayer(a.id).gearHouse.plays, 0, 'migrate 補預設值');
  const bal = store.getStarBalance(a.id), rolls = store.getRollsLeft(a.id);
  for (let i = 0; i < 3; i++) assert.equal(store.startMealGame(a.id).length, 5);
  assert.equal(store.getPlayer(a.id).gearHouse.plays, 3);
  assert.equal(store.getStarBalance(a.id), bal, '開始玩不給星星');
  assert.equal(store.getRollsLeft(a.id), rolls, '不算擲骰次數');
});

test('齒輪小屋獎勵（2026-11-20）：第一次 ⭐3＋免鑰匙神祕寶箱；之後一般寶箱每天 1 個；重置任務後再完成 ⭐3＋一般寶箱；更新前就完成的補給神祕寶箱', () => {
  const { store, a, setDate } = p3Store();
  const p = store.getPlayer(a.id), bal = store.getStarBalance(a.id);
  assert.deepEqual(store.finishMealGame(a.id), { stars: 3, gift: true, chest: false }, '第一次');
  assert.ok(p.story.meal);
  assert.equal(p.bag.giftMysteryChest, 1); assert.equal(p.bag.chest, 0);
  assert.equal(store.getStarBalance(a.id), bal + 3);
  assert.deepEqual(store.finishMealGame(a.id), { stars: 0, gift: false, chest: true }, '同一天重玩：一般寶箱');
  assert.deepEqual(store.finishMealGame(a.id), { stars: 0, gift: false, chest: false }, '同一天再玩：沒有獎勵');
  assert.equal(p.bag.chest, 1); assert.equal(p.bag.giftMysteryChest, 1);
  setDate('2026-11-07T10:00:00');
  assert.deepEqual(store.finishMealGame(a.id), { stars: 0, gift: false, chest: true }, '隔天又有 1 個');
  setDate('2026-11-08T10:00:00');
  delete p.story.meal;   // 回到金島重置任務
  assert.deepEqual(store.finishMealGame(a.id), { stars: 3, gift: false, chest: true }, '重置後再完成：⭐3＋一般寶箱，不再給神祕寶箱');
  assert.equal(store.getStarBalance(a.id), bal + 6);
  assert.equal(p.bag.giftMysteryChest, 1); assert.equal(p.bag.chest, 3);
  assert.equal(store.openChest(a.id, 'giftMysteryChest').kind, 'giftMysteryChest', '神祕寶箱不用鑰匙就能開');
  // 更新前就完成任務的孩子（沒拿過神祕寶箱）：下一次完成補給
  const b = store.addChild({ name: 'B' }), pb = store.getPlayer(b.id);
  pb.story.meal = '2026-11-19';
  assert.deepEqual(store.finishMealGame(b.id), { stars: 0, gift: true, chest: false });
});

test('金島小英雄改成 4 個任務（2026-11-19）：已經拿到的成就保留', () => {
  const { store, a, storage } = p3Store();
  ['ore', 'rail', 'tower'].forEach(k => store.completeStory(a.id, k));
  store.data.achievements[a.id] = Object.assign(store.data.achievements[a.id] || {}, { goldHero: '2026-11-10' });
  store.save();
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  s2.checkAchievements(a.id);
  assert.ok(s2.data.achievements[a.id].goldHero, '舊的徽章還在');
});

test('土島飛行學院（2026-12-05 家長）：王者挑戰版 1／3／5／8 星、一般挑戰版 1／2／4／6 星，超出範圍取最近值', () => {
  assert.deepEqual(G.FLIGHT_STARS, { king: [1, 3, 5, 8], challenge: [1, 2, 4, 6] });
  assert.deepEqual([0, 1, 2, 3].map(n => G.flightStars(n, 'king')), [1, 3, 5, 8]);
  assert.deepEqual([0, 1, 2, 3].map(n => G.flightStars(n, 'challenge')), [1, 2, 4, 6]);
  assert.equal(G.flightStars(3), 6, '沒寫模式當一般挑戰版');
  assert.equal(G.flightStars(-1, 'king'), 1); assert.equal(G.flightStars(9, 'king'), 8); assert.equal(G.flightStars(undefined, 'challenge'), 1);
});

test('土島飛行學院：王者版神祕寶箱在隧道出口到第 3 環之間、不在航線上；飛過去才拿得到，拿完還趕得上第 3 環', async () => {
  const F = await import('../js/flight/flight.js');
  for (const level of ['kid', 'adult']) {
    const course = F.makeCourse(level), c = course.chest, line = course.point(c.at);
    assert.ok(c.at > .93 && c.at < 1, '隧道出口（.93）和第 3 環（1）之間');
    assert.ok(Math.hypot(c.x - line.x, c.y - line.y) > c.reach + 2, '不在航線上');
    const fly = (chase) => {
      const f = F.createFlight(course, { chest: 'mystery' });
      for (let i = 0; i < 3600 && f.status === 'flying'; i++) {
        let t = F.guidance(f).target;
        if (chase && !f.chest.taken && f.passed === 2 && f.progress > .9) t = c;
        F.stepFlight(f, 1 / 60, Math.max(-1, Math.min(1, (Math.atan2(t.x - f.position.x, Math.max(.1, f.position.z - t.z)) - f.heading) * 3)), Math.max(-1, Math.min(1, (t.y - f.position.y) * .6)));
      }
      return f;
    };
    const plain = fly(false), chased = fly(true);
    assert.equal(plain.status, 'won'); assert.equal(plain.chest.taken, false, level + '：照航線飛拿不到寶箱');
    assert.equal(chased.status, 'won', level + '：去拿寶箱也能通關'); assert.equal(chased.chest.taken, true);
  }
  assert.equal(F.createFlight(F.makeCourse('kid')).chest, null, '沒指定就沒有寶箱（主線任務版）');
});

test('土島飛行學院：一般挑戰版的一般寶箱在航線上（照航線飛就拿得到）；挑戰 3 次、王者 5 次機會，用完阿翔救援到終點', async () => {
  const F = await import('../js/flight/flight.js');
  const course = F.makeCourse('kid');
  const steer = (f) => { const t = F.guidance(f).target; return [Math.max(-1, Math.min(1, (Math.atan2(t.x - f.position.x, Math.max(.1, f.position.z - t.z)) - f.heading) * 3)), Math.max(-1, Math.min(1, (t.y - f.position.y) * .6))]; };
  const f = F.createFlight(course, { chest: 'chest' }), line = course.point(f.course.chest.at);
  assert.ok(Math.hypot(f.course.chest.x - line.x, f.course.chest.y - line.y) < .01, '一般寶箱在航線上');
  assert.ok(Math.hypot(course.chest.x - line.x, course.chest.y - line.y) > 2, '不改動共用的航線資料');
  for (let i = 0; i < 3600 && f.status === 'flying'; i++) F.stepFlight(f, 1 / 60, ...steer(f));
  assert.equal(f.status, 'won'); assert.equal(f.chest.taken, true, '照航線飛就拿到一般寶箱');
  // 機會：一直往右撞，看第幾次失敗要救援
  for (const lives of [3, 5]) {
    const g = F.createFlight(course, { chest: 'chest', lives });
    assert.equal(F.livesLeft(g), lives);
    let misses = 0;
    while (F.livesLeft(g) > 0) {
      for (let i = 0; i < 3600 && g.status === 'flying'; i++) F.stepFlight(g, 1 / 60, 1, 0);
      assert.equal(g.status, 'missed'); misses++;
      if (F.livesLeft(g) > 0) F.retryFlight(g);
    }
    assert.equal(misses, lives, lives + ' 次機會：第 ' + lives + ' 次失敗才救援');
    const before = g.passed;
    F.rescueFlight(g);
    assert.equal(g.rescue, true); assert.equal(g.rescuePassed, before);
    for (let i = 0; i < 6000 && g.status === 'flying'; i++) F.stepFlight(g, 1 / 60, 1, 0);   // 搖桿亂推也沒用，阿翔一路遙控
    assert.equal(g.status, 'won', '救援飛到終點'); assert.equal(g.chest.taken, false, '救援時拿不到寶箱');
  }
  assert.equal(F.livesLeft(F.createFlight(course, { assist: true })), Infinity, '主線任務版不限次數');
  // 神祕寶箱：碰到後要自己飛到終點才算；一般寶箱碰到就算
  const m = F.createFlight(F.makeCourse('adult'), { chest: 'mystery', lives: 5 });
  m.chest.taken = true;
  assert.equal(F.chestKept(m), false, '神祕寶箱：還沒抵達終點不算');
  m.status = 'won'; assert.equal(F.chestKept(m), true, '神祕寶箱：自己抵達終點才算');
  m.rescue = true; assert.equal(F.chestKept(m), false, '神祕寶箱：救援抵達不算');
  const n = F.createFlight(course, { chest: 'chest', lives: 3 });
  n.chest.taken = true; n.rescue = true; n.status = 'won';
  assert.equal(F.chestKept(n), true, '一般寶箱：碰到就算（救援也保留，比照火山隧道快車）');
});

test('土島飛行學院：大人版航線＝原型；小孩版放寬；任務版阿翔遙控（模擬飛行）', async () => {
  const F = await import('../js/flight/flight.js');
  const O = await import('../labs/flight-v03/flight.js');
  for (let t = 0; t <= 1; t += .05) assert.deepEqual(F.coursePoint(t), O.coursePoint(t));
  assert.deepEqual(F.makeCourse('adult').gates, O.gates, '大人版金環照原型');
  const kid = F.makeCourse('kid');
  assert.equal(kid.gates[0].radius, 6.5);
  assert.ok(Math.abs(kid.gates[0].x) < Math.abs(O.gates[0].x) * .51, '小孩版彎道幅度減半');
  const fly = (level, assist, steer) => {
    const f = F.createFlight(F.makeCourse(level), { assist }); let hinted = 0;
    for (let i = 0; i < 3600 && f.status === 'flying'; i++) {
      let x = 0, y = 0;
      if (steer) { const t = F.guidance(f).target; x = Math.max(-1, Math.min(1, (Math.atan2(t.x - f.position.x, Math.max(.1, f.position.z - t.z)) - f.heading) * 3)); y = Math.max(-1, Math.min(1, (t.y - f.position.y) * .6)); }
      F.stepFlight(f, 1 / 60, x, y); if (f.drift) hinted++;
    }
    return { f, hinted };
  };
  assert.equal(fly('kid', false, true).f.status, 'won', '照光點飛：小孩版通關');
  assert.equal(fly('kid', false, true).hinted, 0, '照光點飛：不會跳偏離提示');
  const lost = fly('kid', false, false);
  assert.equal(lost.f.status, 'missed'); assert.ok(lost.hinted > 0, '放著不動：先有偏離提示');
  const helped = fly('kid', true, false).f;
  assert.equal(helped.status, 'won', '任務版：放著不動也會被阿翔拉回來通關');
  assert.ok(helped.assists >= 1);
  assert.equal(fly('adult', false, false).f.status, 'missed');
  assert.equal(fly('adult', false, false).hinted, 0, '大人版沒有偏離提示');
});

test('土島飛行學院訓練二（專注飛行）：4 次分心會讓飛機偏掉；要自己修回航線才算修好；照航線修回來可以通關', async () => {
  const F = await import('../js/flight/flight.js');
  const course = F.makeCourse('kid');
  assert.deepEqual(F.FOCUS_EVENTS.map(e => e.kind), ['birds', 'plane', 'balloon', 'rainbow']);
  for (const e of F.FOCUS_EVENTS) for (const g of course.gates) assert.ok(Math.abs(e.at - g.at) > .03, e.kind + ' 不在金環旁邊');
  // 2026-12-08 家長：彩虹改在彩虹隧道中間（其他都在隧道之前）
  const T = (await import('../js/flight/tunnel.js')).tunnel;
  assert.ok(F.FOCUS_EVENTS.filter(e => e.kind !== 'rainbow').every(e => e.at < T.start - .03), '鳥、飛機、熱氣球在彩虹隧道之前');
  const rb = F.FOCUS_EVENTS.find(e => e.kind === 'rainbow'); assert.ok(rb.at > T.start + .08 && rb.at < T.end - .08, '彩虹在隧道中間');
  const fly = (steer) => {
    const f = F.createFlight(course, { distractions: F.FOCUS_EVENTS }); let maxOff = 0, seen = new Set();
    for (let i = 0; i < 3600 && f.status === 'flying'; i++) {
      let x = 0, y = 0;
      if (steer) { const t = F.guidance(f).target; x = Math.max(-1, Math.min(1, (Math.atan2(t.x - f.position.x, Math.max(.1, f.position.z - t.z)) - f.heading) * 3)); y = Math.max(-1, Math.min(1, (t.y - f.position.y) * .6)); }
      if (f.distract && f.distract.state === 'push') { x = 0; maxOff = Math.max(maxOff, f.offset); }   // 分心那一下孩子沒在看
      if (f.distract) seen.add(f.distract.kind);
      F.stepFlight(f, 1 / 60, x, y);
    }
    return { f, maxOff, seen };
  };
  const good = fly(true);
  assert.equal(good.f.status, 'won', '分心後自己修回來：通關');
  assert.equal(good.f.focusFixed, 4, '4 次都修好');
  assert.deepEqual([...good.seen].sort(), ['balloon', 'birds', 'plane', 'rainbow']);
  assert.ok(good.maxOff > 1.5, '分心時真的偏掉了（' + good.maxOff.toFixed(2) + ' 公尺）');
  const idle = fly(false);
  assert.equal(idle.f.status, 'missed', '不修：錯過金環');
  assert.ok(idle.f.focusFixed < 4, '不修就不會全部算修好');
  // 重試：沒修好的事件重新等待
  F.retryFlight(idle.f);
  assert.equal(idle.f.distract, null);
  assert.ok(idle.f.events.every(e => e.state === 'wait' || e.state === 'done'));
  assert.equal(F.createFlight(course).events.length, 0, '其他模式沒有分心事件');
});

test('火島《熔岩跳跳路》（2026-11-24 三關）：六種結果 3／5／5／7／7／8 星（2026-11-25 原 4／8／8／12／12／15）；只結算一次；三關只算一次小遊戲；中途保留成績；下一關要先正常過前一關；三關成就', () => {
  const { store, a } = p3Store();
  assert.equal(G.minigameOf('fire', () => 0.5), 'lava');
  assert.deepEqual(G.LAVA_STARS, { easyRescue: 3, easyClear: 5, hardRescue: 5, hardClear: 7, kingRescue: 7, kingClear: 8 });
  const mk = (id) => { store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
    store.data.adventure.minigames.push({ id, childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'lava' }); };
  const ach = (id) => G.LAVA_ACH.find(x => x.id === id).check(store, a.id);
  const bag = JSON.stringify(store.getPlayer(a.id).bag);
  // [結果, 簡易版成績, 困難版成績, 星星]
  const cases = [['easyRescue', 'rescue', null, 3], ['easyClear', 'clear', null, 5], ['hardRescue', 'clear', null, 5], ['hardClear', 'clear', null, 7],
    ['kingRescue', 'clear', 'clear', 7], ['kingClear', 'clear', 'clear', 8]];
  cases.forEach(([outcome, easy, hard, stars], k) => {
    mk('lv' + k);
    const bal = store.getStarBalance(a.id);
    store.saveLavaStage(a.id, 'easy', easy);
    if (hard) store.saveLavaStage(a.id, 'hard', hard);
    assert.equal(store.getStarBalance(a.id), bal, '進下一關前不先發星');
    const m = store.finishLava(a.id, outcome);
    assert.equal(m.stars, stars, outcome);
    assert.equal(store.getStarBalance(a.id), bal + stars);
    assert.equal(store.getPendingMinigame(a.id), null, '三關結束只用掉這一筆小遊戲');
    assert.throws(() => store.finishLava(a.id, outcome), /沒有可以玩/, '不能重複領星');
    if (k === 0) assert.equal(ach('lavaEasy'), false, '救援不算成就');
    if (k === 1) assert.equal(ach('lavaEasy'), true);
    if (k === 2) assert.equal(ach('lavaHard'), false);
    if (k === 3) assert.equal(ach('lavaHard'), true);
    if (k === 4) assert.equal(ach('lavaKing'), false);
    if (k === 5) assert.equal(ach('lavaKing'), true);
  });
  mk('lv9');
  assert.throws(() => store.finishLava(a.id, 'hardClear'), /簡易版還沒過關/);
  assert.throws(() => store.saveLavaStage(a.id, 'hard', 'clear'), /簡易版還沒過關/);
  store.saveLavaStage(a.id, 'easy', 'clear');
  assert.throws(() => store.finishLava(a.id, 'kingClear'), /困難版還沒過關/);
  store.saveLavaStage(a.id, 'hard', 'rescue');
  assert.equal(store.finishLava(a.id, 'hardClear').stars, 5, '困難版救援過，一律 5 星');
  mk('lv10'); store.saveLavaStage(a.id, 'easy', 'rescue');
  assert.equal(store.finishLava(a.id, 'easyClear').stars, 3, '簡易版救援過，一律 3 星');
  assert.equal(JSON.stringify(store.getPlayer(a.id).bag), bag, '洛洛的防護罩不動背包');
});

test('小遊戲紀錄重新載入（2026-11-22 修正）：撈魚、熔岩跳跳路的遊戲種類與簡易版成績都保留', () => {
  const { store, a, storage } = p3Store();
  store.data.adventure.minigames.push({ id: 'f1', childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'fish' });
  store.data.adventure.minigames.push({ id: 'l1', childId: a.id, date: '2026-11-01', status: 'pending', caught: 0, stars: 0, ts: 1, game: 'lava', lava: { easy: 'clear' } });
  store.save();
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  const f = s2.data.adventure.minigames.find(m => m.id === 'f1'), l = s2.data.adventure.minigames.find(m => m.id === 'l1');
  assert.equal(f.game, 'fish', '撈魚不會變成抓住星星');
  assert.deepEqual([l.game, l.lava.easy], ['lava', 'clear']);
});

test('齒輪小屋紀錄與洛洛示範重新載入後保留（2026-11-23 修正：之前會被洗掉，神祕寶箱可能重複給）', () => {
  const { store, a, storage } = p3Store();
  store.finishMealGame(a.id); store.finishMealGame(a.id);
  store.markLavaDemo(a.id);
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  const g = s2.getPlayer(a.id).gearHouse;
  assert.equal(g.giftDone, store.today()); assert.equal(g.chestDate, store.today());
  assert.deepEqual(s2.finishMealGame(a.id), { stars: 0, gift: false, chest: false }, '重新載入後不會再給神祕寶箱或一般寶箱');
  assert.equal(s2.lavaDemoSeen(a.id), true);
  assert.equal(s2.lavaDemoSeen(s2.addChild({ name: 'B' }).id), false);
});

// ---------- 家庭點數尺度（2026-11-24）：typicalDay；倍率＝typicalDay / 200 ----------
const S = require('../js/store.js');
test('點數尺度：預設 200；舊存檔補 200、舊家庭不再詢問、新家庭要詢問；匯出／匯入保留', () => {
  assert.equal(migrate({ children: [] }).settings.typicalDay, 200);
  assert.equal(migrate({ children: [{ id: 'c', name: 'A' }] }).flags.scaleAsked, true, '已有孩子的舊家庭不跳詢問');
  assert.equal(migrate({ children: [] }).flags.scaleAsked, false, '還沒有孩子：新增第一個孩子時詢問');
  assert.equal(migrate({ children: [], settings: { typicalDay: 0 } }).settings.typicalDay, 200, '不合法的值回到 200');
  const { store } = makeStore();
  store.addChild({ name: 'A' });
  store.setTypicalDay(20, { firstAsk: true });
  const s2 = new Store({ storage: memoryStorage(), seed: false });
  s2.importJSON(store.exportJSON());
  assert.equal(s2.getTypicalDay(), 20);
  assert.equal(s2.data.flags.scaleAsked, true);
});

test('點數尺度：scale = 1 時所有數值和目前完全相同', () => {
  const { store } = tsStore(0);
  assert.equal(store.pointScale(), 1);
  for (let n = 1; n <= 600; n++) assert.equal(S.starsForNetAt(n, 200), starsForNet(n));
  [1, 3, 5, 10, 20, 30, 50, 100, 200, 500, 1000, 3000].forEach(x => assert.equal(store.scalePoints(x), x));
  assert.deepEqual(G.TREASURES.map(t => store.treasurePrice(t.id)), G.TREASURES.map(t => t.price));
  assert.equal(store.previewScale(200).stars, 40);
  assert.equal(store.previewScale(200).level, 1000);
  assert.equal(store.previewScale(200).special, 20);
  assert.ok(store.getAchievements(store.getChildren()[0].id).filter(a => /^earn/.test(a.id)).every(a => a.name === '獲得 ' + a.earn + ' 分'));
});

test('點數尺度：typicalDay = 20 → 星星、寶物價格、里程碑、特殊任務、等級正確換算，沒有 0 或小數', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A', startPoints: 0 });
  store.setTypicalDay(20, { firstAsk: true });
  assert.equal(store.pointScale(), 0.1);
  // 星星：除數 max(1, 5×0.1)＝1 → 一分一顆
  assert.deepEqual([1, 7, 20].map(n => S.starsForNetAt(n, 20)), [1, 7, 20]);
  assert.deepEqual([1, 25, 50].map(n => S.starsForNetAt(n, 50)), [1, 20, 40], '中額制：除數 5×0.25＝1.25');
  assert.deepEqual([1, 3, 4].map(n => S.starsForNetAt(n, 400)), [1, 1, 1], '大於 200 也正常（除數 10）');
  // 寶物價格：10→1、50→5、100→10、200→20
  assert.deepEqual(G.TREASURES.map(t => store.treasurePrice(t.id)), [1, 1, 10, 10, 5, 5, 5, 5, 5, 5, 5, 20]);
  G.TREASURES.forEach(t => { const v = store.treasurePrice(t.id); assert.ok(Number.isInteger(v) && v >= 1); });
  // 小數點 / 0 檢查：各種原始值與尺度
  [1, 7, 13, 33, 77, 199].forEach(td => [1, 3, 5, 10, 20, 50, 100, 500, 1000].forEach(x => {
    const v = S.scalePoints(x, td); assert.ok(Number.isInteger(v) && v >= 1, td + ':' + x + '→' + v);
  }));
  // 特殊任務 +2
  assert.equal(store.addSpecialTask(a.id, Object.keys(G.SPECIAL_TASKS || { praise: 1 })[0] || 'praise').task.points, 2);
  // 等級：每 100 分一級
  const big = store.addItem({ kind: 'bonus', name: '大', points: 30 });
  for (let i = 0; i < 4; i++) store.recordItem(a.id, big.id);   // 120 分
  assert.equal(store.getLevel(a.id).level, 2);
  // 里程碑：每 +50 黃金鑰匙、每 +100 神祕寶箱
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 2);
  assert.equal(store.data.adventure.mapChests.filter(c => c.source === 'milestone').length, 1);
  // 分數成就：獲得 100 分（原 1000）
  assert.ok(store.checkAchievements(a.id).some(x => x.id === 'earn1000' && x.name === '獲得 100 分'));
  const ach = store.getAchievements(a.id).find(x => x.id === 'earn1000');
  assert.equal(ach.name, '獲得 100 分'); assert.equal(ach.done, true);
  // 星星結算
  assert.equal(store.settleToday(a.id).baseStars, 120);
});

test('點數尺度：中途修改只影響之後，不重複發放；等級只升不降；已拿到的成就不收回', () => {
  const { store } = makeStore();
  const a = store.addChild({ name: 'A', startPoints: 0 });
  const p = store.addItem({ kind: 'bonus', name: 'p', points: 100 });
  for (let i = 0; i < 26; i++) store.recordItem(a.id, p.id);   // 2600 分（200 制）
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 5);
  assert.equal(store.getLevel(a.id).level, 3);
  const settled = store.settleToday(a.id).stars;
  const chests = store.data.adventure.mapChests.length, buy = store.treasurePrice('shield');
  assert.equal(buy, 10);
  store.allowPinReset();
  store.setTypicalDay(20);                                      // 門檻變成 1/10
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 5, '不會因門檻變低一次補發黃金鑰匙');
  assert.equal(store.data.adventure.mapChests.length, chests, '不補發神祕寶箱');
  assert.equal(store.getSettlement(a.id).stars, settled, '已結算星星不變');
  assert.equal(store.getLevel(a.id).level, 3, '等級不因門檻變低暴衝（只升不降）');
  const before = store.checkAchievements(a.id).filter(x => /^earn/.test(x.id));
  assert.deepEqual(before, [], '分數成就靜默標記，不跳劇場');
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: 'q', points: 50 }).id);   // 之後 +50 → 1 把鑰匙
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 6);
  // 改回大額：已拿到的成就不收回、等級不降
  store.setTypicalDay(200);
  assert.ok(store.getAchievements(a.id).find(x => x.id === 'earn1000').done);
  assert.ok(store.getLevel(a.id).level >= 3);
  assert.equal(store.getPlayer(a.id).bag.goldenKey, 6);
  // 沒解鎖家長密碼不能改
  store.data.parentPin = '1234'; store.lockParent();
  assert.throws(() => store.setTypicalDay(50), /家長密碼/);
});

test('點數尺度：新家庭第一次選小額制，沒改過的範例項目一併換算；改過的不動；之後再改不換算', () => {
  const ctx = makeStore();
  const store = new Store({ storage: memoryStorage(), seed: true, now: () => new Date('2026-11-06T10:00:00') });
  const brush = store.data.items.find(i => i.name === '刷牙');
  const hw = store.data.items.find(i => i.name === '完成功課'); hw.points = 12;   // 家長改過
  store.addChild({ name: 'A' });
  store.setTypicalDay(20, { firstAsk: true, seedRescale: true });
  assert.equal(brush.points, 1);
  assert.equal(hw.points, 12, '改過的不動');
  const bad = store.data.items.find(i => i.name === '違反約定'); assert.equal(bad.points, -1);
  const ch = store.data.challenges.find(c => /淨得分/.test(c.name));
  if (ch) { assert.equal(ch.target, 10); assert.equal(ch.name, '本週淨得分 10 點'); }
  store.data.items.concat(store.data.rewards).forEach(x => { const v = x.points != null ? x.points : x.cost; if (typeof v === 'number') assert.ok(Number.isInteger(v) && v !== 0); });
  store.setTypicalDay(50, { firstAsk: true, seedRescale: true });
  assert.equal(brush.points, 1, '不是從 200 改的 → 不再換算');
  void ctx;
});

// ---------- 好習慣升級（graduation，2026-11-24） ----------
const GR = require('../js/graduation.js');
/** 從 2026-11-02（週一）開始的 Store；items 建立在 10/26 之前，整週都能算 */
function gradStore() {
  const ctx = makeStore('2026-10-20T09:00:00');
  const a = ctx.store.addChild({ name: '小安' });
  const b = ctx.store.addChild({ name: '小樂' });
  const brush = ctx.store.addItem({ kind: 'task', name: '刷牙', points: 5, frequency: { type: 'daily' } });
  const hw = ctx.store.addItem({ kind: 'task', name: '完成功課', points: 10, frequency: { type: 'weekdays' } });
  const run = ctx.store.addItem({ kind: 'task', name: '運動', points: 8, frequency: { type: 'weeklyN', n: 3 } });
  const help = ctx.store.addItem({ kind: 'bonus', name: '主動幫忙', points: 5 });
  const bad = ctx.store.addItem({ kind: 'penalty', name: '發脾氣', points: 3 });
  /** 在某天替孩子完成任務／加分 */
  const doOn = (childId, item, day) => { ctx.setDate(day + 'T08:00:00'); if (item.kind === 'task') ctx.store.completeTask(childId, item.id); else ctx.store.recordItem(childId, item.id); };
  return Object.assign(ctx, { a, b, brush, hw, run, help, bad, doOn });
}
const WEEKS = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16'];   // 4 個整週（週一）
const dayOf = (ws, i) => S.addDaysKey(ws, i);

test('好習慣升級：預設 4 週、85%；每天任務每週 6 天剛好達標、5 天差一點沒達標（進度重算、沒有失敗訊息）', () => {
  const g = gradStore();
  assert.deepEqual(g.brush.grad, { off: false, weeks: 4, rate: 85, n: 3 });
  assert.equal(g.bad.grad, undefined, '扣分項目不升級');
  WEEKS.forEach(ws => [0, 1, 2, 3, 4, 5].forEach(i => g.doOn(g.a.id, g.brush, dayOf(ws, i))));   // 每週 6/7＝85.7%
  g.setDate('2026-11-23T09:00:00');
  let p = g.store.getGradProgress(g.a.id, g.brush.id);
  assert.deepEqual([p.streak, p.ready, p.left, p.avg], [4, true, 0, 86]);
  // 差一點：最後一週只有 5 天（71%）
  const h = gradStore();
  WEEKS.forEach((ws, k) => [0, 1, 2, 3, 4, 5].slice(0, k === 3 ? 5 : 6).forEach(i => h.doOn(h.a.id, h.brush, dayOf(ws, i))));
  h.setDate('2026-11-23T09:00:00');
  p = h.store.getGradProgress(h.a.id, h.brush.id);
  assert.deepEqual([p.streak, p.ready, p.left], [0, false, 4], '最近一週沒達標 → 從 0 重新累積');
  assert.deepEqual(h.store.getGradReminders(), []);
  // 本週進行中
  h.doOn(h.a.id, h.brush, '2026-11-23');
  assert.deepEqual(h.store.getGradProgress(h.a.id, h.brush.id).thisWeek, { mode: 'days', done: 1, target: 7 });
});

test('好習慣升級：平日只算週一到週五（週末做不算）、每週 N 次與沒有頻率的加分以次數計算', () => {
  const g = gradStore();
  // 平日：每週一～五都做 → 100%；週末另外做不影響
  WEEKS.forEach(ws => [0, 1, 2, 3, 4].forEach(i => g.doOn(g.a.id, g.hw, dayOf(ws, i))));
  g.setDate('2026-11-23T09:00:00');
  assert.equal(g.store.gradWeekRate(g.a.id, g.hw, WEEKS[0]), 1);
  assert.equal(g.store.getGradProgress(g.a.id, g.hw.id).ready, true);
  // 4/5＝80% 不到 85%；家長把門檻調成 80 → 達標
  const h = gradStore();
  WEEKS.forEach(ws => [0, 1, 2, 3].forEach(i => h.doOn(h.a.id, h.hw, dayOf(ws, i))));
  h.setDate('2026-11-23T09:00:00');
  assert.equal(h.store.gradWeekRate(h.a.id, h.hw, WEEKS[0]), 0.8);
  assert.equal(h.store.getGradProgress(h.a.id, h.hw.id).ready, false);
  h.store.updateItem(h.hw.id, { grad: { rate: 80 } });
  assert.equal(h.store.getGradProgress(h.a.id, h.hw.id).ready, true);
  // 每週 3 次：第 3 週只有 2 次 → 只連續 1 週
  const r = gradStore();
  WEEKS.forEach((ws, k) => [0, 2, 4].slice(0, k === 2 ? 2 : 3).forEach(i => r.doOn(r.a.id, r.run, dayOf(ws, i))));
  r.setDate('2026-11-23T09:00:00');
  assert.deepEqual(WEEKS.map(w => r.store.gradWeekRate(r.a.id, r.run, w)), [1, 1, 0, 1]);
  assert.equal(r.store.getGradProgress(r.a.id, r.run.id).streak, 1);
  // 沒有頻率的加分：預設每週 3 次
  WEEKS.forEach(ws => [1, 1, 3].forEach(i => r.doOn(r.a.id, r.help, dayOf(ws, i))));
  r.setDate('2026-11-23T09:00:00');
  assert.equal(r.store.getGradProgress(r.a.id, r.help.id).ready, true, '同一天 2 次也算次數');
  // 不升級
  r.store.updateItem(r.help.id, { grad: { off: true } });
  assert.equal(r.store.getGradProgress(r.a.id, r.help.id).eligible, false);
  assert.equal(GR.gradRule({ kind: 'task', frequency: { type: 'once' } }), null, '單次任務不升級');
});

test('好習慣升級：共同任務 A 升級，B 不受影響；要家長密碼；送一個免鑰匙神祕寶箱', () => {
  const g = gradStore();
  WEEKS.forEach(ws => [0, 1, 2, 3, 4, 5, 6].forEach(i => { g.doOn(g.a.id, g.brush, dayOf(ws, i)); g.doOn(g.b.id, g.brush, dayOf(ws, i)); }));
  g.setDate('2026-11-23T09:00:00');
  assert.equal(g.store.getGradReminders().length, 2);
  g.store.data.parentPin = '1234'; g.store.lockParent();
  assert.throws(() => g.store.graduate(g.a.id, g.brush.id), /家長密碼/);
  g.store.allowPinReset();
  const res = g.store.graduate(g.a.id, g.brush.id, { note: '你每天都記得，好棒！' });
  assert.equal(res.chest, true);
  assert.equal(g.store.getPlayer(g.a.id).bag.giftMysteryChest, 1);
  assert.equal(g.store.getPlayer(g.b.id).bag.giftMysteryChest, 0);
  assert.equal(g.store.isGraduated(g.a.id, g.brush.id), true);
  assert.equal(g.store.isGraduated(g.b.id, g.brush.id), false);
  assert.deepEqual(g.store.getTodayTasks(g.a.id).map(t => t.task.name).includes('刷牙'), false, 'A 的按鈕移走');
  assert.deepEqual(g.store.getTodayTasks(g.b.id).map(t => t.task.name).includes('刷牙'), true, 'B 照常');
  assert.deepEqual(g.store.getGradReminders().map(x => x.childId), [g.b.id]);
  assert.equal(g.store.getPendingCeremonies(g.a.id)[0].state.note, '你每天都記得，好棒！');
  g.store.markCeremonySeen(g.a.id, g.brush.id);
  assert.equal(g.store.getPendingCeremonies(g.a.id).length, 0, '典禮只播一次');
  assert.deepEqual(g.store.getHabitBadges(g.a.id).map(x => x.name), ['刷牙高手']);
});

test('好習慣升級：升級後「今天我也有做到」不加點數、不影響今日淨得分與星星', () => {
  const g = gradStore();
  g.setDate('2026-11-23T09:00:00');
  g.store.allowPinReset();
  g.store.graduate(g.a.id, g.brush.id, { force: true });
  const total = g.store.getTotal(g.a.id), net = g.store.getTodayNet(g.a.id), recs = g.store.data.records.length;
  assert.throws(() => g.store.completeTask(g.a.id, g.brush.id), /已經升級/);
  assert.equal(g.store.toggleHabitDone(g.a.id, g.brush.id), true);
  assert.equal(g.store.habitDoneToday(g.a.id, g.brush.id), true);
  assert.deepEqual([g.store.getTotal(g.a.id), g.store.getTodayNet(g.a.id), g.store.data.records.length], [total, net, recs]);
  g.store.recordItem(g.a.id, g.help.id);   // 其他項目照常
  assert.equal(g.store.settleToday(g.a.id).baseStars, 1, '星星只算其他加分（5 分 → 1 顆）');
  assert.equal(g.store.toggleHabitDone(g.a.id, g.brush.id), false, '再按一次取消');
});

test('好習慣升級：「先問問孩子」14 天後、「再等等」7 天後才再提醒', () => {
  const g = gradStore();
  WEEKS.forEach(ws => [0, 1, 2, 3, 4, 5, 6].forEach(i => { g.doOn(g.a.id, g.brush, dayOf(ws, i)); if (i < 5) g.doOn(g.a.id, g.hw, dayOf(ws, i)); }));
  g.setDate('2026-11-23T09:00:00');
  assert.equal(g.store.getGradReminders().length, 2);
  g.store.snoozeGrad(g.a.id, g.brush.id, 'ask');
  g.store.snoozeGrad(g.a.id, g.hw.id, 'wait');
  assert.equal(g.store.getGradReminders().length, 0);
  // 之後每天都繼續做，維持達標
  let kept = '2026-11-23';
  const keep = (to) => { for (let d = kept; d <= to; d = S.addDaysKey(d, 1)) { kept = S.addDaysKey(d, 1); g.doOn(g.a.id, g.brush, d); if ([1, 2, 3, 4, 5].includes(S.parseDateKey(d).getDay())) g.doOn(g.a.id, g.hw, d); } };
  keep('2026-11-29'); g.setDate('2026-11-29T20:00:00');
  assert.deepEqual(g.store.getGradReminders().map(x => x.name), [], '第 6 天還不提醒');
  keep('2026-11-30'); g.setDate('2026-11-30T20:00:00');
  assert.deepEqual(g.store.getGradReminders().map(x => x.name), ['完成功課'], '再等等：7 天後');
  keep('2026-12-07'); g.setDate('2026-12-06T20:00:00');
  assert.ok(!g.store.getGradReminders().some(x => x.name === '刷牙'), '第 13 天還不提醒');
  g.setDate('2026-12-07T20:00:00');
  assert.ok(g.store.getGradReminders().some(x => x.name === '刷牙'), '先問問孩子：14 天後');
});

test('好習慣升級：回到練習 → 恢復加分、進度重算；徽章不收回、神祕寶箱不重複發；再升級典禮再播一次', () => {
  const g = gradStore();
  g.setDate('2026-11-23T09:00:00');
  g.store.allowPinReset();
  g.store.graduate(g.a.id, g.brush.id, { force: true });
  g.store.markCeremonySeen(g.a.id, g.brush.id);
  g.store.ungraduate(g.a.id, g.brush.id);
  assert.equal(g.store.isGraduated(g.a.id, g.brush.id), false);
  assert.ok(g.store.completeTask(g.a.id, g.brush.id).points === 5, '恢復加分');
  assert.equal(g.store.getGradProgress(g.a.id, g.brush.id).streak, 0, '進度從今天重新計算');
  assert.deepEqual(g.store.getHabitBadges(g.a.id).map(x => x.name), ['刷牙高手'], '徽章保留');
  const again = g.store.graduate(g.a.id, g.brush.id, { force: true });
  assert.equal(again.chest, false);
  assert.equal(g.store.getPlayer(g.a.id).bag.giftMysteryChest, 1, '寶箱只發一次');
  assert.equal(g.store.getHabitBadges(g.a.id).length, 1, '徽章不重複');
  assert.equal(g.store.getPendingCeremonies(g.a.id).length, 1);
});

test('好習慣升級：稱號依升級數量 1／3／6／10／15 變化；新挑戰點數比升級項目高', () => {
  const g = gradStore();
  g.setDate('2026-11-23T09:00:00');
  g.store.allowPinReset();
  assert.equal(g.store.getHabitTitle(g.a.id).title, null);
  const names = [];
  for (let i = 0; i < 15; i++) names.push(g.store.addItem({ kind: 'task', name: '習慣' + i, points: 5 }));
  const seen = [];
  names.forEach((it, i) => { g.store.graduate(g.a.id, it.id, { force: true }); seen.push((g.store.getHabitTitle(g.a.id).title || {}).name); });
  assert.deepEqual([seen[0], seen[1], seen[2], seen[5], seen[9], seen[14]], ['銀刃衛士', '銀刃衛士', '幻影遊俠', '破曉劍聖', '聖龍騎兵', '星辰統帥']);
  assert.equal(g.store.getHabitTitle(g.b.id).count, 0, '另一位孩子不受影響');
  const ideas = g.store.suggestChallenges(g.a.id, g.hw.id);
  assert.ok(ideas.length >= 3 && ideas.every(x => x.points >= 12), '完成功課 10 分 → 新挑戰 12 分');
  const made = g.store.addChallengeItem(g.a.id, ideas[0]);
  assert.deepEqual([made.kind, made.childIds, made.points], ['task', [g.a.id], 12]);
});

test('好習慣升級：JSON 匯出／匯入後升級狀態、紀錄、設定都保留；舊存檔補預設', () => {
  const g = gradStore();
  g.setDate('2026-11-23T09:00:00');
  g.store.allowPinReset();
  g.store.updateItem(g.help.id, { grad: { weeks: 6, rate: 90, n: 4 } });
  g.store.graduate(g.a.id, g.brush.id, { force: true, note: '加油' });
  g.store.toggleHabitDone(g.a.id, g.brush.id);
  g.store.snoozeGrad(g.a.id, g.hw.id, 'ask');
  const s2 = new Store({ storage: memoryStorage(), seed: false, now: () => new Date('2026-11-23T10:00:00') });
  s2.importJSON(g.store.exportJSON());
  assert.equal(s2.isGraduated(g.a.id, g.brush.id), true);
  assert.equal(s2.habitDoneToday(g.a.id, g.brush.id), true);
  assert.equal(s2.data.graduation[g.a.id][g.brush.id].note, '加油');
  assert.equal(s2.data.graduation[g.a.id][g.hw.id].snoozeUntil, '2026-12-07');
  assert.deepEqual(s2.getItem(g.help.id).grad, { off: false, weeks: 6, rate: 90, n: 4 });
  assert.equal(s2.getPlayer(g.a.id).bag.giftMysteryChest, 1);
  const old = migrate({ children: [{ id: 'c', name: 'A' }], items: [{ id: 'i', kind: 'task', name: '刷牙', points: 5 }, { id: 'p', kind: 'penalty', name: '扣', points: -3 }] });
  assert.deepEqual(old.graduation, {});
  assert.deepEqual(old.items[0].grad, { off: false, weeks: 4, rate: 85, n: 3 });
  assert.equal(old.items[1].grad, undefined);
});

test('寶物平衡（2026-11-24 家長）：寶箱 3～8 星或溜冰鞋／6 面骰／12 面骰；星星商店可買命運重骰券', () => {
  const { store, a } = p3Store();
  const outs = [0.0, 0.54, 0.55, 0.69, 0.7, 0.84, 0.85, 0.999].map(v => { const seq = [v, 0.999]; store.random = () => seq.shift(); return store._rollRegularChest(a.id, '測試'); });
  assert.deepEqual(outs.map(o => o.stars || Object.keys(o.items)[0]), [8, 8, 'skates', 'skates', 'd6', 'd6', 'd12', 'd12']);
  const lows = [0.0].map(v => { const seq = [v, 0.0]; store.random = () => seq.shift(); return store._rollRegularChest(a.id, '測試').stars; });
  assert.deepEqual(lows, [3]);
  const before = store.getStarBalance(a.id);
  store.buyItem(a.id, 'rerollTicket');
  assert.equal(store.getPlayer(a.id).bag.rerollTicket, 1);
  assert.equal(store.getStarBalance(a.id), before - 15);
});

test('星星商店（2026-11-25 家長）：神奇骰子 ⭐50 每週 2 顆、飛行翼 ⭐100（2026-12-09 原 150）每週 1 個；下週重算', () => {
  const { store, a, setDate } = p3Store();
  store._ledger(a.id, 1000, '測試');
  assert.equal(store.shopWeeklyLeft(a.id, 'd6'), null, '沒有每週上限');
  store.buyItem(a.id, 'magicDice'); store.buyItem(a.id, 'magicDice');
  assert.equal(store.shopWeeklyLeft(a.id, 'magicDice'), 0);
  assert.throws(() => store.buyItem(a.id, 'magicDice'), /每週最多買 2 個/);
  store.buyItem(a.id, 'wings');
  assert.throws(() => store.buyItem(a.id, 'wings'), /每週最多買 1 個/);
  const p = store.getPlayer(a.id);
  assert.deepEqual([p.bag.magicDice, p.bag.wings], [2, 1]);
  setDate('2026-11-16T10:00:00');   // 下週一
  assert.deepEqual([store.shopWeeklyLeft(a.id, 'magicDice'), store.shopWeeklyLeft(a.id, 'wings')], [2, 1]);
});

test('魔法鞋（2026-11-29 改版）：⭐40 每週 2 個；在前後 3 格內選一格（往前或往後）、不占擲骰與前進道具次數、每天 1 個；任務格擋住往前；落點照常觸發；存檔保留', () => {
  const { store, a, push, storage } = p3Store();
  store._ledger(a.id, 200, '測試');
  store.buyItem(a.id, 'magicShoes'); store.buyItem(a.id, 'magicShoes');
  assert.throws(() => store.buyItem(a.id, 'magicShoes'), /每週最多買 2 個/);
  const p = store.getPlayer(a.id);
  p.story.ore = '2026-11-01';   // 第 5 格任務已完成
  store.setPlayerTile(a.id, 10);
  assert.deepEqual(store.magicShoesOptions(a.id).targets, [7, 8, 9, 11, 12, 13]);
  assert.throws(() => store.useMagicShoes(a.id, 14), /前後 3 格/);
  const lim0 = store.getItemLimitsToday(a.id).move;
  push(0.1, 0.0);
  const r = store.useMagicShoes(a.id, 12);                    // 第 12 格寶箱
  assert.deepEqual([r.path, r.back, p.pos, r.event.type], [[11, 12], false, 12, 'chest']);
  assert.equal(store.getItemLimitsToday(a.id).move, lim0, '不占前進道具次數');
  assert.throws(() => store.useMagicShoes(a.id, 13), /每天只能用 1 個/);
  // 隔天：往後走
  store.getLimits = () => Object.assign({}, require('../js/store.js').DEFAULT_LIMITS, { shoes: 5 });
  const r2 = store.useMagicShoes(a.id, 9);                    // 第 9 格機會
  assert.deepEqual([r2.path, r2.back, r2.event.type], [[11, 10, 9], true, 'chance']);
  assert.ok(p.maxReached >= 12, '往後不會改最遠紀錄');
  // 任務格擋住往前：第 5 格任務還沒完成
  delete p.story.ore; store.setPlayerTile(a.id, 3); p.bag.magicShoes = 1;
  const o = store.magicShoesOptions(a.id);
  assert.deepEqual([o.targets, o.forwardMax], [[1, 2, 4, 5], 2]);
  assert.match(o.reason, /礦工求助/);
  assert.throws(() => store.useMagicShoes(a.id, 6), /往前最多 2 格/);
  // 存檔保留
  store.save();
  const s2 = new Store({ storage, seed: false, now: () => store.now() });
  assert.equal(s2.getPlayer(a.id).bag.magicShoes, 1);
});

test('木島 → 水島（2026-11-28 修正）：木島結局後直接到水島第 0 格；不在木島終點或水島沒開時不動', () => {
  globalThis.__cgpWaterOpen = true; delete globalThis.__cgpWaterClosed;
  try {
    delete require.cache[require.resolve('../js/game.js')];
    const { store, a } = p3Store();
    const p = store.getPlayer(a.id);
    p.island = 'wood'; store.setPlayerTile(a.id, 50);
    if (store.getBoard(a.id).id !== 'wood' || !G.nextIsland) return;
    assert.equal(store.slideToWater(a.id), null, '不在終點：不動');
    store.setPlayerTile(a.id, store.getBoard(a.id).tiles.length - 1);
    const dest = store.slideToWater(a.id);
    if (G.nextIsland('wood') === 'water') { assert.deepEqual([dest.island, p.island, p.pos], ['water', 'water', 0]); }
    else assert.equal(dest, null, '水島沒開：維持原本做法');
  } finally { globalThis.__cgpWaterClosed = true; delete globalThis.__cgpWaterOpen; }
});

test('水島 → 下一座島（2026-12-02 修正）：結局演完直接出發；第 100 格小白鯨不能載出水島', () => {
  G.registerBoard('water', G.buildWater());
  try {
    const { store, a } = p3Store();
    const p = store.getPlayer(a.id);
    p.island = 'water'; store.setPlayerTile(a.id, 50);
    Object.keys(G.STORIES).forEach(k => { if (G.STORIES[k].island === 'water') p.story[k] = '2026-11-19'; });   // 水島任務都完成了
    assert.equal(store.getBoard(a.id).id, 'water');
    assert.equal(store.leaveWater(a.id), null, '不在終點：不動');
    assert.equal(store.belugaAtExit(a.id), false);
    store.setPlayerTile(a.id, store.getBoard(a.id).tiles.length - 1);
    assert.equal(store.belugaAtExit(a.id), true);
    assert.throws(() => store.belugaRide(a.id), /只能在海裡游/);
    const dest = store.leaveWater(a.id);
    assert.deepEqual([dest.island, p.island, p.pos], ['gold', 'gold', 0], '火島沒開：直接回金島起點');
    assert.equal(store.leaveWater(a.id), null, '已經離開水島：不再動');
  } finally { delete G.BOARDS.water; }
});

test('神祕寶箱跟著孩子換島（2026-11-28）：舊島還沒撿的寶箱，下次冒險出現在現在這座島', () => {
  const { store, a } = p3Store();
  store._addMapChest(a.id, 'milestone');
  store._addMapChest(a.id, 'milestone');
  assert.equal(store.placeMapChests(a.id), 2);
  assert.equal(store.getMapChests(a.id).length, 2);
  const p = store.getPlayer(a.id);
  p.island = 'wood'; store.setPlayerTile(a.id, 10);
  assert.equal(store.getMapChests(a.id).length, 0, '還沒重新放置');
  store.placeMapChests(a.id);
  const list = store.getMapChests(a.id);
  assert.equal(list.length, 2, '兩個都搬到木島');
  const tiles = store.getBoard(a.id).tiles;
  assert.ok(list.every(c => c.island === 'wood' && c.n >= 12 && c.tileId === tiles[c.n].id), '放在現在這座島前方還沒走到的格子');
});

test('火島骨架（2026-11-28；2026-12-06 正式開放）：測試裡水島關掉時火島也不出現； 101 格、4 個場景、格子類型與熔岩危險格（防護罩擋住／沒有就後退 2 格）', () => {
  assert.equal(G.FIRE_OPEN, true, '2026-12-06 正式開放');
  assert.ok(!G.BOARDS.fire, '水島關掉（__cgpWaterClosed）時不會出現火島');
  const fb = G.buildFire();
  assert.equal(fb.tiles.length, 101);
  assert.deepEqual(fb.regions.map(r => [r.id, r.from, r.to]), [['fire-01', 0, 20], ['fire-02', 21, 40], ['fire-03', 41, 65], ['fire-04', 66, 100]]);
  const of = (t) => fb.tiles.filter(x => x.type === t).map(x => x.n);
  assert.deepEqual(of('hazard'), [27, 44, 59, 76, 86]);
  assert.deepEqual(of('minigame'), [7, 15, 24, 37, 47, 62, 72, 93]);
  [5, 30, 55, 80, 90].forEach(n => assert.equal(fb.tiles[n].type, 'normal', '主線格底層是一般格：' + n));
  [26, 28, 43, 45, 58, 60, 75, 77, 85, 87].forEach(n => assert.equal(fb.tiles[n].type, 'normal', '危險格前後是一般格：' + n));
  assert.equal(fb.tiles[59].hazard, 'rockfall');
  // 掛上火島，測危險格
  const { store, a, push } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 25); p.bag.d6 = 3; p.bag.shield = 1;
    push(1.5 / 6);
    let r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.type, r.event.shielded, p.pos, p.bag.shield], ['hazard', true, 27, 0], '防護罩擋住、留在原地');
    store.setPlayerTile(a.id, 25);
    push(1.5 / 6);
    r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.type, r.event.backPath, p.pos], ['hazard', [26, 25], 25], '沒有防護罩：後退 2 格');
    assert.match(r.event.text, /岩漿小溪[\s\S]*往後退 2 格/);
    // 2026-12-03：第 57 格機會「熱氣流前進 2 格」會落在第 59 格落石 → 改成飛過去停在 60，不後退
    store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 56);
    push(0.5 / 6, 0);
    r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.type, r.event.extraPath, r.event.flyOver, p.pos], ['chance', [58, 59, 60], true, 60], '飛過危險格停在 60');
    assert.equal(r.event.text, '一架小無人機飛過來！抓住它飛過落石區，額外前進 3 格！', '一句話、前進 3 格');
    assert.ok(!r.event.then, '第 60 格是一般格，不再觸發事件');
  } finally { delete G.BOARDS.fire; }
});

test('火島第 1、2 批劇情（2026-11-29）：第 5 格經過就觸發（不擋路）、第 30 格走到就停、完成各 ⭐3；故事進度可存回、重置任務會清掉沿路短句與黑塊', () => {
  assert.deepEqual([G.STORIES.otis.island, G.STORIES.otis.tile, !!G.STORIES.otis.gate], ['fire', 5, false]);
  assert.deepEqual([G.STORIES.farm.island, G.STORIES.farm.tile, G.STORIES.farm.gate], ['fire', 30, true]);
  const fb = G.buildFire();
  const { store, a, push } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 2); p.bag.d12 = 5;
    assert.deepEqual(p.fire, { seen: {} }, '舊存檔補上火島進度');
    push(5.5 / 12);   // 擲出 6：經過第 5 格不會停
    let r = store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 8, '第 5 格不擋路');
    assert.equal(store.waterGate(a.id), 30, '前方的關卡是第 30 格');
    store.setPlayerTile(a.id, 25);
    push(11.5 / 12);   // 擲出 12：走到第 30 格就停
    r = store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 30, '走到第 30 格就停，剩下步數作廢');
    assert.equal(store.waterTaskHere(a.id), 'farm');
    assert.throws(() => store.rollDice(a.id, 'd12'), /先完成「受損的農田」/);
    const before = store.getStarBalance(a.id);
    store.setFireFlag(a.id, 'block', true);
    assert.equal(store.completeStory(a.id, 'farm'), true);
    assert.equal(store.completeStory(a.id, 'otis'), true);
    assert.equal(store.getStarBalance(a.id) - before, 6, '兩個任務各 ⭐3');
    assert.equal(store.waterTaskHere(a.id), null, '完成後可以往前');
    assert.throws(() => store.setFireFlag(a.id, 'nope', true), /沒有這個火島紀錄/);
    store.setFireFlag(a.id, 'intro', true);
    assert.equal(store.markFireNote(a.id, 'n2'), true);
    assert.equal(store.markFireNote(a.id, 'n2'), false, '同一輪不重播');
    // 存檔重新載入：火島進度保留
    const q = migrate(JSON.parse(JSON.stringify(store.data))).adventure.players[a.id];
    assert.deepEqual([q.fire.intro, q.fire.block, q.fire.seen.n2], [true, true, true]);
    // 重置任務：沿路短句、黑塊重來；洛洛登場只播一次
    p.storyAsk = 'fire';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.deepEqual(p.fire, { intro: true, friend: false, seen: {}, block: false, d1: 0, d2: 0, d3: 0, done80: false, crew: false, launched: false });
    assert.ok(!p.story.farm && !p.story.otis);
  } finally { delete G.BOARDS.fire; }
});

test('火島第 3 批（2026-11-30）：第 55 格走到就停、⭐3、「咚咚的朋友」成就；朋友紀錄在任務重置後保留', () => {
  assert.deepEqual([G.STORIES.dongdong.island, G.STORIES.dongdong.tile, G.STORIES.dongdong.gate], ['fire', 55, true]);
  const fb = G.buildFire();
  const { store, a, push } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 50); p.bag.d12 = 3;
    p.story.farm = '2026-11-06';
    push(11.5 / 12);
    store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 55, '走到第 55 格就停');
    assert.equal(store.waterTaskHere(a.id), 'dongdong');
    assert.throws(() => store.rollDice(a.id, 'd12'), /先完成「岩石巨怪的石頭村莊」/);
    const before = store.getStarBalance(a.id);
    store.setFireFlag(a.id, 'friend', true);
    assert.equal(store.completeStory(a.id, 'dongdong'), true);
    assert.equal(store.getStarBalance(a.id) - before, 3);
    p.storyAsk = 'fire';
    store.answerStoryReset(a.id, true);
    assert.equal(p.fire.friend, true, '任務重置：朋友紀錄保留（成就不會消失）');
    assert.ok(!p.story.dongdong);
  } finally { delete G.BOARDS.fire; }
});

test('火島第 80 格第 1 天（2026-12-01）：走到就停、看完 ⭐3、今天剩下的擲骰和前進道具作廢、隔天恢復；中斷進度可存回', () => {
  assert.deepEqual([G.STORIES.igniDay1.island, G.STORIES.igniDay1.tile, G.STORIES.igniDay1.gate], ['fire', 80, true]);
  const fb = G.buildFire();
  const { store, a, push } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 75); p.bag.d12 = 5; p.bag.skates = 2;
    ['otis', 'farm', 'dongdong'].forEach((k) => { p.story[k] = '2026-11-01'; });
    push(11.5 / 12);
    store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 80, '走到第 80 格就停');
    assert.equal(store.waterTaskHere(a.id), 'igniDay1');
    store.setFireFlag(a.id, 'd1', 2);
    assert.equal(migrate(JSON.parse(JSON.stringify(store.data))).adventure.players[a.id].fire.d1, 2, '中斷進度存回');
    const before = store.getStarBalance(a.id);
    assert.equal(store.finishFireDay1(a.id), true);
    assert.equal(store.getStarBalance(a.id) - before, 3, '第 1 天 ⭐3');
    assert.equal(p.fire.d1, 0);
    assert.equal(store.fireRestToday(a.id), true, '劇情日：今天的冒險到這裡');
    assert.throws(() => store.rollDice(a.id, 'd12'), /今天的劇情冒險已經完成了/);
    assert.throws(() => store.useSkates(a.id), /今天的劇情冒險已經完成了/);
    store.now = () => new Date('2026-11-07T10:00:00');
    assert.equal(store.fireRestToday(a.id), false, '隔天恢復');
  } finally { delete G.BOARDS.fire; }
});

test('火島第 80 格第 2、3 天（2026-12-03 第 5 批）：快車主線星星只算一次並解鎖、遙控器只給一個、第 2 天 ⭐3＋神奇骰子＋劇情日、第 3 天解鎖往前；重玩一天演完', () => {
  assert.deepEqual(['igniDay2', 'igniDay3'].map(k => [G.STORIES[k].tile, G.STORIES[k].gate]), [[80, true], [80, true]]);
  const fb = G.buildFire();
  const { store, a, big } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 80); p.bag.d12 = 5;
    ['otis', 'farm', 'dongdong', 'igniDay1'].forEach((k) => { p.story[k] = '2026-11-01'; });
    assert.equal(store.waterTaskHere(a.id), 'igniDay2');
    assert.throws(() => store.finishStoryTunnel('nobody'), /./);
    const bal0 = store.getStarBalance(a.id), dice0 = p.bag.magicDice;
    assert.equal(store.finishStoryTunnel(a.id, 12), 8, '主線星星最多 8 顆');
    assert.equal(store.tunnelUnlocked(a.id), true, '搭過快車：小遊戲格開始出現快車');
    assert.equal(store.finishStoryTunnel(a.id, 5), 0, '同一輪只算一次');
    assert.equal(store.giveDroneRemote(a.id), true);
    assert.equal(store.giveDroneRemote(a.id), false, '遙控器只給一個');
    store.setFireFlag(a.id, 'd2', 3);
    assert.equal(migrate(JSON.parse(JSON.stringify(store.data))).adventure.players[a.id].fire.d2, 3, '中斷進度存回');
    assert.equal(store.finishFireDay2(a.id), true);
    assert.equal(store.getStarBalance(a.id) - bal0, 11, '快車 8＋第 2 天 3');
    assert.equal(p.bag.magicDice - dice0, 1, '第 2 天另給神奇骰子');
    assert.equal(store.fireRestToday(a.id), true, '第 2 天也是劇情日');
    assert.equal(store.waterTaskHere(a.id), 'igniDay3');
    store.getChild(a.id).tester = true;
    assert.equal(store.fireRestToday(a.id), false, '測試孩子不用等隔天');
    store.getChild(a.id).tester = false;
    store.now = () => new Date('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.fireRestToday(a.id), false);
    store.setFireFlag(a.id, 'd3', 1);
    assert.equal(store.finishFireDay3(a.id), true);
    assert.equal(store.fireRestToday(a.id), false, '第 3 天看完可以照常擲骰');
    assert.equal(store.waterTaskHere(a.id), null, '第 80 格解鎖');
    assert.equal(p.fire.done80, true);
    // 重玩（任務重置）：三天一天演完、遙控器不再給第二個、神奇骰子照給
    store.data.adventure.players[a.id].storyAsk = 'fire';
    store.answerStoryReset(a.id, true);
    assert.equal(p.fire.done80, true, '任務重置保留「演完過」');
    ['otis', 'farm', 'dongdong'].forEach((k) => { p.story[k] = '2026-11-07'; });
    assert.equal(store.waterTaskHere(a.id), 'igniDay1');
    store.finishFireDay1(a.id);
    assert.equal(store.fireRestToday(a.id), false, '重玩：第 1 天不算劇情日');
    assert.equal(store.giveDroneRemote(a.id), false);
    const d1 = p.bag.magicDice; store.finishFireDay2(a.id);
    assert.equal(p.bag.magicDice - d1, 1); assert.equal(p.bag.droneRemote, 1);
    assert.equal(store.fireRestToday(a.id), false);
    store.finishFireDay3(a.id);
    assert.equal(store.waterTaskHere(a.id), null);
  } finally { delete G.BOARDS.fire; }
});

test('火島第 6 批（2026-12-04）：第 90 格火箭搶修隊走到就停、⭐3、全對才有成就旗標；第 100 格先安全發射才通關、石門碎片只給一塊、下一擲回金島；重置保留成就旗標', () => {
  assert.deepEqual(['rocketCrew', 'launch'].map(k => [G.STORIES[k].tile, G.STORIES[k].gate]), [[90, true], [100, true]]);
  const fb = G.buildFire();
  const { store, a, push } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'fire'; store.setPlayerTile(a.id, 85); p.bag.d12 = 5;
    ['otis', 'farm', 'dongdong', 'igniDay1', 'igniDay2', 'igniDay3'].forEach((k) => { p.story[k] = '2026-11-01'; });
    push(11.5 / 12);
    store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 90, '走到第 90 格就停');
    assert.equal(store.waterTaskHere(a.id), 'rocketCrew');
    assert.throws(() => store.rollDice(a.id, 'd12'), /先完成「火箭搶修隊」/);
    assert.throws(() => store.finishFireLaunch(a.id), /不在火箭發射台/);
    const bal0 = store.getStarBalance(a.id);
    assert.equal(store.finishRocketCrew(a.id, false), true);
    assert.equal(store.getStarBalance(a.id) - bal0, 3, '火箭搶修隊 ⭐3');
    assert.equal(!!p.fire.crew, false, '有選錯：沒有成就旗標');
    assert.equal(store.fireRestToday(a.id), false, '第 90 格不是劇情日');
    assert.equal(store.waterTaskHere(a.id), null);
    store.setPlayerTile(a.id, 95);
    push(11.5 / 12);
    const res = store.rollDice(a.id, 'd12');
    assert.equal(p.pos, 100);
    assert.equal(res.event.fireLaunch, true, '第 100 格先演發射');
    assert.equal(!!res.event.clear, false, '還沒通關');
    assert.equal(store.waterTaskHere(a.id), 'launch');
    assert.equal(store.fireGetShard(a.id), true);
    assert.equal(store.fireGetShard(a.id), false, '石門碎片只給一塊');
    const chest0 = p.bag.giftMysteryChest || 0, bal1 = store.getStarBalance(a.id);
    const ev = store.finishFireLaunch(a.id);
    assert.equal(ev.clear.first, true);
    assert.equal(ev.clear.next, '金島', '下一擲回金島（不提土島）');
    assert.equal(p.bag.giftMysteryChest - chest0, 1, '第一次通關：神祕寶箱 ×1');
    assert.equal(store.getStarBalance(a.id) - bal1, 3, '安全發射 ⭐3');
    assert.equal(p.bag.stoneShard, 1);
    assert.equal(p.fire.launched, true);
    assert.equal(p.islandClears.fire, 1);
    // 任務重置：成就旗標、石門碎片保留；第 90 格全對 → 成就旗標
    p.fire.crew = false;
    store.data.adventure.players[a.id].storyAsk = 'fire';
    store.setPlayerTile(a.id, 90);
    store.answerStoryReset(a.id, true);
    assert.equal(p.fire.launched, true, '重置保留「看過發射」');
    ['otis', 'farm', 'dongdong', 'igniDay1', 'igniDay2', 'igniDay3'].forEach((k) => { p.story[k] = '2026-11-07'; });
    assert.equal(store.finishRocketCrew(a.id, true), true);
    assert.equal(p.fire.crew, true, '全對：成就旗標');
    assert.equal(migrate(JSON.parse(JSON.stringify(store.data))).adventure.players[a.id].fire.crew, true, '存檔保留');
    assert.equal(p.bag.stoneShard, 1, '重置不會拿走碎片');
  } finally { delete G.BOARDS.fire; }
});

test('火島無人機遙控器（2026-12-03 第 5 批）：只在火島、每天 1 次、30 分以上 ⭐5＋無人機載我 ×2、10～20 分 ⭐1、0 分沒有；無人機載我只能往前 1～3 格、任務格擋住', () => {
  const fb = G.buildFire();
  const { store, a, big } = p3Store();
  G.registerBoard('fire', fb);
  try {
    const p = store.getPlayer(a.id);
    assert.equal(require('../js/store.js').DEFAULT_LIMITS.remote, 1);
    assert.throws(() => store.startDrone(a.id), /沒有無人機遙控器/);
    p.bag.droneRemote = 1;
    assert.throws(() => store.startDrone(a.id), /只能在火島/);
    p.island = 'fire'; store.setPlayerTile(a.id, 60);
    const bal0 = store.getStarBalance(a.id);
    store.startDrone(a.id);
    assert.equal(store.startDrone(a.id), true, '開了還沒結算可以接著玩');
    let r = store.finishDrone(a.id, 30);
    assert.deepEqual([r.pass, r.stars, r.rides, p.bag.droneRide], [true, 5, 2, 2]);
    assert.throws(() => store.finishDrone(a.id, 30), /沒有可以結算/, '只結算一次');
    assert.throws(() => store.startDrone(a.id), /充電中/);
    assert.equal(p.bag.droneRemote, 1, '遙控器不會用掉');
    store.now = () => new Date('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    store.startDrone(a.id); r = store.finishDrone(a.id, 20);
    assert.deepEqual([r.pass, r.stars, r.rides], [false, 1, 0]);
    store.now = () => new Date('2026-11-08T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    store.startDrone(a.id); r = store.finishDrone(a.id, 0);
    assert.deepEqual([r.stars, r.rides], [0, 0]);
    assert.equal(store.getStarBalance(a.id) - bal0, 6 + 40, '＋兩天的生活點數換的星星');
    // 無人機載我
    ['otis', 'farm', 'dongdong'].forEach((k) => { p.story[k] = '2026-11-01'; });
    assert.deepEqual(store.droneRideOptions(a.id).targets, [61, 62, 63], '只能往前');
    const lim0 = store.getItemLimitsToday(a.id).move;
    r = store.useDroneRide(a.id, 63);
    assert.deepEqual([r.from, p.pos, p.bag.droneRide], [60, 63, 1]);
    assert.equal(store.getItemLimitsToday(a.id).move, lim0, '不占前進道具次數');
    // 2026-12-27 家長：每天最多 2 次，沒用完的留在背包，隔天可以再用
    p.bag.droneRide = 3;
    store.useDroneRide(a.id, 64);
    assert.equal(store.getItemLimitsToday(a.id).droneRide, 0);
    const at = p.pos;
    assert.throws(() => store.useDroneRide(a.id, at + 1), /每天只能用 2 次/);
    assert.deepEqual([p.pos, p.bag.droneRide], [at, 2], '擋下來時不扣道具、不前進');
    store.now = () => new Date('2026-11-09T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.getItemLimitsToday(a.id).droneRide, 2, '隔天重新算');
    store.setPlayerTile(a.id, 79);
    assert.deepEqual(store.droneRideOptions(a.id).targets, [80], '第 80 格任務擋住');
    assert.throws(() => store.useDroneRide(a.id, 81), /往前載 1～1 格/);
    p.island = 'gold';
    assert.throws(() => store.useDroneRide(a.id, 80), /只能在火島/);
  } finally { delete G.BOARDS.fire; }
});

test('火山隧道快車（2026-12-02 原型）：路線一定有路走、星星 8 顆照區域分配、寶箱在最後一道挑戰、主線版固定且沒有寶箱', () => {
  const T = require('../js/tunnel.js');
  for (let seed = 1; seed <= 200; seed++) {
    const c = T.buildCourse('challenge', seed);
    assert.deepEqual(T.validateCourse(c), [], 'seed ' + seed);
    const per = {}; c.stars.forEach(s => { per[s.zone] = (per[s.zone] || 0) + 1; });
    assert.deepEqual(per, { garage: 1, cave: 2, lava: 3, steam: 2 });
    assert.equal(c.items.filter(it => it.chest).length, 1);
    assert.ok(c.chest.s / c.length >= 0.85 && c.chest.s / c.length <= 0.9);
  }
  for (let seed = 1; seed <= 200; seed++) {   // 王者挑戰版（2026-12-02）：一樣有路可走，障礙比一般版密，只有跳躍箭頭，寶箱是神祕寶箱
    const k = T.buildCourse('king', seed), n = T.buildCourse('challenge', seed);
    assert.deepEqual(T.validateCourse(k), [], 'king seed ' + seed);
    assert.ok(k.items.length >= n.items.length * 1.15, '王者障礙比較密：' + k.items.length + ' vs ' + n.items.length);   // 平均約 1.67 倍（2026-12-02 穿插單一障礙後）
    assert.ok(k.arrows.every(a => a.dir === 'j'));
    assert.equal(k.chest.kind, 'mystery'); assert.equal(n.chest.kind, 'chest');
  }
  assert.deepEqual([T.MODES.challenge.name, T.MODES.king.name, T.MODES.king.speed], ['一般挑戰版', '王者挑戰版', 1.5]);
  // 2026-12-02 家長：「一行 2 個障礙」的組合不連著出現，中間穿插 1 個障礙（validateCourse 也檢查兩排距離）
  ['story', 'challenge', 'king'].forEach(m => { for (let sd = 1; sd <= 200; sd++) { const ps = T.buildCourse(m, sd).patterns; for (let i = 1; i < ps.length; i++) assert.ok(!(T.DOUBLE[ps[i].name] && T.DOUBLE[ps[i - 1].name]), m + ' ' + sd + '：' + ps[i - 1].name + '→' + ps[i].name); } });
  // 引路標記（2026-12-03）：沿建議路線、不壓岩石蒸氣（validateCourse 檢查）、星星道具附近不放；王者版沒有；左右箭頭拿掉只留跳躍箭頭
  ['story', 'challenge'].forEach(m => [1, 2, 3].forEach(sd => { const c = T.buildCourse(m, sd); assert.ok(c.guides.length > 120, m + ' 標記夠多：' + c.guides.length);
    assert.ok(c.arrows.every(a => a.dir === 'j'));
    c.guides.forEach(g => assert.ok(!c.stars.some(x => Math.abs(x.s - g.s) < 2.6 && Math.abs(x.lane * T.CFG.lane - g.lat) < 1.2), '星星附近不放')); }));
  assert.equal(T.buildCourse('king', 1).guides.length, 0);
  assert.equal(T.TUNES.train.length, 38, '火車快飛 38 個音（簡譜 jianpu.space 第 10 首）');
  // 防護罩示範區（2026-12-03 家長）：每趟一段——防護罩、同跑道兩顆石頭、第二顆後面一顆星星；其他兩條跑道空著；主線版固定
  ['story', 'challenge', 'king'].forEach(m => [1, 2, 3, 4].forEach(sd => {
    const c = T.buildCourse(m, sd), sh = c.powers.filter(p => p.show);
    assert.equal(sh.length, 1, m + ' 一個示範防護罩');
    const rocks = c.items.filter(o => o.show);
    assert.deepEqual(rocks.map(o => [o.k, o.lane, o.s - sh[0].s]), [['rock', sh[0].lane, 12], ['rock', sh[0].lane, 22]]);
    assert.ok(c.stars.some(x => x.lane === sh[0].lane && Math.abs(x.s - sh[0].s - 25.6) < 0.01), '石頭後面有星星');
    assert.ok(!c.items.some(o => !o.show && o.s > sh[0].s - 2 && o.s < sh[0].s + 26), '旁邊兩條跑道空著');
  }));
  assert.deepEqual(T.buildCourse('story', 1).powers.map(p => [p.kind, p.s]), T.buildCourse('story', 77).powers.map(p => [p.kind, p.s]), '主線版固定');
  // 2026-12-03 家長：主線版飛起來後空中 2 顆星星（總數仍 8）；引路標記帶到星星、寶箱
  const sc = T.buildCourse('story'), fp = sc.powers.find(p => p.kind === 'fly');
  assert.deepEqual(sc.stars.filter(x => x.air).map(x => [x.lane, x.s - fp.s, x.h]), [[fp.lane, 14, 3.6], [fp.lane, 26, 3.6]]);
  assert.equal(sc.stars.length, 8);
  assert.ok(sc.guides.some(g => g.h > 3 && g.s > fp.s && g.s < fp.s + 40), '飛行那段標記在空中');
  const near = (c, x) => c.guides.some(g => Math.abs(g.s - x.s) < 6 && Math.abs(g.lat - x.lane * T.CFG.lane) < 0.6);
  sc.stars.forEach(st => assert.ok(near(sc, st), '主線版每顆星星都有標記帶過去：' + st.s));
  [1, 2, 3, 4, 5].forEach(sd => { const c = T.buildCourse('challenge', sd); assert.ok(c.guides.some(g => Math.abs(g.s - c.chest.s) < 6 && Math.abs(g.lat) < 0.5 && g.h > 1), '標記跳過岩漿溝帶去寶箱'); });
  // 道具（2026-12-02）：主線 4 個四種各一；挑戰版 10 個（2026-12-04 由 5 加倍）；寶箱前 130 公尺內沒有道具；不和障礙重疊（validateCourse 已檢查）
  assert.deepEqual(T.buildCourse('story').powers.map(p => p.kind).sort(), ['boost', 'fly', 'shield', 'slow']);
  [1, 2, 3].forEach(sd => ['challenge', 'king'].forEach(m => { const c = T.buildCourse(m, sd); assert.equal(c.powers.length, 10, '2026-12-04 家長：挑戰版道具加倍'); assert.ok(c.powers.every(p => p.s < c.chest.s - 130)); }));
  assert.deepEqual(Object.keys(T.POWERS).map(k => [k, T.POWERS[k].secs]), [['boost', 3], ['slow', 5], ['fly', 4], ['shield', 3]]);
  assert.deepEqual(['story', 'challenge', 'king'].map(m => T.MODES[m].fxScale || 1), [1, 2, 2], '2026-12-04：一般、王者挑戰版道具效果時間加倍');
  const a = T.buildCourse('story', 1), b = T.buildCourse('story', 99);
  assert.deepEqual(T.validateCourse(a), []);
  assert.equal(a.chest, null, '主線版只有星星');
  assert.deepEqual(a.items.map(x => [x.k, x.lane, x.s]), b.items.map(x => [x.k, x.lane, x.s]), '主線版固定排列');
  assert.ok(!a.patterns.some(p => p.name === 'combo'), '主線版不放連續操作');
});

test('火山隧道快車整合（2026-12-03）：家長設定先解鎖（要密碼、存檔保留）；結算 ⭐ 上限 8、一般版一般寶箱、王者版神祕寶箱、救援保底 1、只結算一次', () => {
  const { store, a, storage } = p3Store();
  assert.equal(store.tunnelUnlocked(a.id), false);
  store._parentUnlocked = false;
  assert.throws(() => store.setTunnelUnlock(true), /家長密碼/);
  store._parentUnlocked = true; store.setTunnelUnlock(true);
  assert.equal(store.tunnelUnlocked(a.id), true);
  const back = migrate(JSON.parse(storage.getItem(STORAGE_KEY)));
  assert.equal(back.settings.tunnelUnlock, true, '存檔保留');
  const mk = () => { store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
    store.data.adventure.minigames.push({ id: 'm' + Math.random(), childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'tunnel' }); };
  const p = store.getPlayer(a.id), bal0 = store.getStarBalance(a.id), chest0 = p.bag.chest, gift0 = p.bag.giftMysteryChest;
  mk(); let r = store.finishTunnel(a.id, { mode: 'challenge', result: 'arrive', stars: 12, chest: 1 });
  assert.deepEqual([r.stars, r.chest, r.chestKind, p.bag.chest - chest0], [8, 1, 'chest', 1], '星星最多 8 顆；一般寶箱');
  assert.throws(() => store.finishTunnel(a.id, { stars: 3 }), /沒有可以玩/, '不能重複領');
  mk(); r = store.finishTunnel(a.id, { mode: 'king', result: 'arrive', stars: 5, chest: 1 });
  assert.deepEqual([r.stars, r.chestKind, p.bag.giftMysteryChest - gift0], [5, 'giftMysteryChest', 1], '王者：神祕寶箱（免鑰匙）');
  mk(); r = store.finishTunnel(a.id, { mode: 'challenge', result: 'rescue', stars: 0, chest: 0 });
  assert.equal(r.stars, 1, '救援抵達保底 1 顆');
  assert.equal(store.getStarBalance(a.id) - bal0, 14);
  mk(); store.getPendingMinigame(a.id).game = 'lava';
  assert.throws(() => store.finishTunnel(a.id, { stars: 3 }), /沒有可以玩的火山隧道快車/);
  store.setTunnelUnlock(false); assert.equal(store.tunnelUnlocked(a.id), false);
  p.tunnelUnlocked = '2026-12-03'; assert.equal(store.tunnelUnlocked(a.id), true, '第 5 批：第 2 天搭過就解鎖');
});

test('火山隧道快車整合（2026-12-03）：火島小遊戲格解鎖前一定是熔岩跳跳路；解鎖後一半熔岩跳跳路、一半火山隧道快車', () => {
  const pickAt = (unlock, r) => {
    const { store, a } = p3Store();
    store._parentUnlocked = true; store.setTunnelUnlock(unlock);
    const p = store.getPlayer(a.id), n = store.getBoard(a.id).tiles.findIndex(t => t.type === 'minigame');
    p.island = 'fire'; store.setPlayerTile(a.id, n); p.island = 'fire';
    store.random = () => r;
    const ev = store._resolveTile(a.id, 0);
    return [store.getPendingMinigame(a.id) && store.getPendingMinigame(a.id).game, ev.title];
  };
  assert.deepEqual(pickAt(false, 0.1), ['lava', '🎮 小遊戲：熔岩跳跳路']);
  assert.deepEqual(pickAt(true, 0.1), ['tunnel', '🎮 小遊戲：火山隧道快車']);
  assert.deepEqual(pickAt(true, 0.9), ['lava', '🎮 小遊戲：熔岩跳跳路']);
});

test('土島第 0 批骨架（2026-12-06，預覽）：101 格、4 個場景、格子類型與沙塵暴；搭火箭到第 0 格先停住，前進基地完成 ⭐3 才能往前', () => {
  assert.equal(G.EARTH_OPEN, false, '還沒開放給孩子');
  assert.ok(!G.BOARDS.earth, '沒打開預覽時不會出現土島');
  const eb = G.buildEarth();
  assert.equal(eb.tiles.length, 101);
  assert.deepEqual(eb.regions.map(r => [r.id, r.from, r.to]), [['earth-01', 0, 15], ['earth-02', 16, 45], ['earth-03', 46, 75], ['earth-04', 76, 100]]);
  const of = (t) => eb.tiles.filter(x => x.type === t).map(x => x.n);
  assert.deepEqual(of('hazard'), [9, 25, 36, 60, 86]);
  assert.ok(of('hazard').every(n => eb.tiles[n].hazard === 'sandstorm'));
  assert.deepEqual([of('chest').length, of('chance').length, of('fate').length, of('minigame').length], [10, 12, 7, 8], '數量比照火島');
  [20, 30, 40, 45, 50, 55, 65, 78, 95, 97].forEach(n => assert.equal(eb.tiles[n].type, 'normal', '主線格底層是一般格：' + n));
  [8, 10, 24, 26, 35, 37, 59, 61, 85, 87].forEach(n => assert.equal(eb.tiles[n].type, 'normal', '沙塵暴前後是一般格：' + n));
  assert.deepEqual([G.STORIES.earthBase.island, G.STORIES.earthBase.tile, G.STORIES.earthBase.gate], ['earth', 0, true]);
  const { store, a, push } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', eb);
  try {
    const p = store.getPlayer(a.id);
    assert.deepEqual(p.earth, { seen: {}, list: null, cook: null, oneDay: { list: false, cook: false, resto: false, trip: false }, tripDate: '', tripStep: 0, food: {}, book: { page: 0, pos: 0, arr: -1 }, wake: null, wakeBest: null, resto: null, opened: false, photo: null, split: true, s59: true, clerk: { n: 0, day: '' }, market: {} }, '舊存檔補上土島進度（2026-12-08 加超市找東西紀錄；12-09 加料理進度；12-10 加超市小店員、拆天；12-12 加四島之旅；12-13 尋寶書；12-14 幫小齒起床；12-15 看過正式開幕）');
    p.island = 'fire'; G.storiesOf('fire').forEach(k => { p.story[k] = '2026-11-01'; }); store.setPlayerTile(a.id, 100); p.bag.d6 = 5; p.bag.shield = 0;
    push(face(4));
    let r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.travel && r.travel.island, p.island, p.pos, r.path], ['earth', 'earth', 0, []], '搭火箭到土島：這一擲停在第 0 格');
    assert.equal(store.waterTaskHere(a.id), 'earthBase');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「火星前進基地」/);
    store.setEarthFlag(a.id, 'intro', true);
    assert.throws(() => store.setEarthFlag(a.id, 'x', true), /沒有這個土島紀錄/);
    const before = store.getStarBalance(a.id);
    assert.equal(store.finishEarthBase(a.id), true);
    assert.equal(store.getStarBalance(a.id) - before, 3, '前進基地 ⭐3');
    assert.deepEqual([p.earth.intro, p.earth.base], [true, true]);
    assert.equal(store.markEarthNote(a.id, 'n2'), true); assert.equal(store.markEarthNote(a.id, 'n2'), false, '沿路短句只播一次');
    // 沙塵暴：沒有防護罩被風吹回 2 格；有防護罩擋住
    store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 7); push(face(2));
    r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.type, r.event.hazard, r.event.backPath, p.pos], ['hazard', 'sandstorm', [8, 7], 7]);
    assert.match(r.event.title, /沙塵暴/); assert.match(r.event.text, /被風吹回 2 格/);
    p.bag.shield = 1; push(face(2));
    r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.shielded, p.pos, p.bag.shield], [true, 9, 0], '防護罩擋住沙塵暴');
    // 機會卡用土島文字
    store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 5); push(face(1), 0);
    r = store.rollDice(a.id, 'd6');
    assert.equal(r.event.type, 'chance'); assert.match(r.event.text, /駱駝商隊/);
    // 2026-12-07 駱駝商隊落在沙塵暴格（84 → 86）：直接穿過，前進 3 格
    store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 83); push(face(1), 0);
    r = store.rollDice(a.id, 'd6');
    assert.deepEqual([r.event.type, r.event.flyOver, r.event.extraPath, p.pos], ['chance', true, [85, 86, 87], 87]);
    assert.match(r.event.text, /駱駝不怕沙塵暴！[\s\S]*穿過沙塵暴，額外前進 3 格/);
    // 任務重置：基地、沿路短句重來，降落過場不再播
    store.answerStoryReset(a.id, false);
    p.storyAsk = 'earth';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.deepEqual(p.earth, { intro: true, base: false, seen: {}, market: {}, list: null, cook: null, clerk: { n: 0, day: '' }, oneDay: { list: false, cook: false, resto: false, trip: false }, resto: null, split: true, s59: true, tripDate: '', tripStep: 0, food: {}, book: { page: 0, pos: 0, arr: -1 }, wake: null, wakeBest: null, opened: false, photo: null });   // 超市小店員接過幾位：重置任務不清
    assert.ok(!p.story.earthBase);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島第 1 批（2026-12-07，預覽）：飛行學院第 20、30、40 格、第 45 格遇見萊莫都是走到就停；完成各 ⭐3，訓練三給飛行學員證（只給一次、重置不收回）', () => {
  assert.deepEqual(['flight1', 'flight2', 'flight3', 'lemoMeet'].map(k => [G.STORIES[k].island, G.STORIES[k].tile, G.STORIES[k].gate]),
    [['earth', 20, true], ['earth', 30, true], ['earth', 40, true], ['earth', 45, true]]);
  const eb = G.buildEarth();
  const { store, a, push } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', eb);
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; p.story.earthBase = '2026-11-01'; p.bag.d6 = 20; p.bag.shield = 0;
    store.setPlayerTile(a.id, 17);
    push(face(6));
    let r = store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 20, '第 20 格走到就停（剩下步數作廢）');
    assert.equal(store.waterTaskHere(a.id), 'flight1');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「訓練一：飛機保養」/);
    assert.throws(() => store.finishEarthStory(a.id, 'flight2'), /現在不在這一關/);
    assert.throws(() => store.finishEarthStory(a.id, 'earthBase'), /沒有這個土島任務/);
    let s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'flight1'), { first: true, pass: false, diary: false, board2: false });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '訓練一 ⭐3');
    // 訓練二、三、萊莫
    for (const [n, id] of [[30, 'flight2'], [40, 'flight3'], [45, 'lemoMeet']]) {
      store.setPlayerTile(a.id, n);
      assert.equal(store.waterTaskHere(a.id), id);
      s0 = store.getStarBalance(a.id);
      const res = store.finishEarthStory(a.id, id);
      assert.equal(res.first, true); assert.equal(res.pass, id === 'flight3', '只有訓練三給學員證');
      assert.equal(store.getStarBalance(a.id) - s0, 3, id + ' ⭐3');
    }
    assert.equal(p.bag.flightPass, 1);
    // 第 45 格完成後可以往前
    push(face(1)); r = store.rollDice(a.id, 'd6');
    assert.equal(p.island, 'earth'); assert.equal(p.pos, 46);
    // 任務重置：學員證不收回、再完成不重給
    store.answerStoryReset(a.id, false); p.storyAsk = 'earth';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.equal(p.bag.flightPass, 1, '重置不收回學員證');
    if (!p.story.flight3) { store.setPlayerTile(a.id, 40); assert.equal(store.finishEarthStory(a.id, 'flight3').pass, false, '已經有學員證就不再給'); assert.equal(p.bag.flightPass, 1); }
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島第 2 批（2026-12-08，預覽）：第 50、55 格萊莫的超市走到就停；完成各 ⭐3、存找東西紀錄，第 55 格給萊莫的小板板（只給一次、重置不收回）', () => {
  assert.deepEqual(['market50', 'market55'].map(k => [G.STORIES[k].island, G.STORIES[k].tile, G.STORIES[k].gate]), [['earth', 50, true], ['earth', 55, true]]);
  const { store, a, push } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    delete p.earth.market;
    assert.deepEqual(store.getPlayer(a.id).earth.market, {}, '舊存檔補上超市紀錄');
    p.island = 'earth'; p.bag.d6 = 20; p.bag.shield = 0;
    ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet'].forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 47);
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 50, '第 50 格走到就停');
    assert.equal(store.waterTaskHere(a.id), 'market50');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「萊莫的超市：找東西大作戰」/);
    assert.throws(() => store.finishEarthStory(a.id, 'market55'), /現在不在這一關/);
    let s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'market50', { find: { sec: 42.4, opens: 5 } }), { first: true, pass: false, diary: false, board2: false });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '第 50 格 ⭐3');
    assert.deepEqual(p.earth.market.find1, { sec: 42, opens: 5 }, '存第 50 格找東西紀錄');
    assert.ok(!p.bag.lemoDiary, '第 50 格還沒有日記');
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 55, '第 55 格走到就停');
    s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'market55', { find: { sec: 12, opens: 3 } }), { first: true, pass: false, diary: true, board2: false });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '第 55 格 ⭐3');
    assert.deepEqual(p.earth.market, { find1: { sec: 42, opens: 5 }, find2: { sec: 12, opens: 3 } });
    assert.equal(p.bag.lemoDiary, 1, '小板板放進背包');
    push(face(1)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 56, '完成後可以往前');
    // 任務重置：紀錄清空、日記不收回；再完成不重給
    store.answerStoryReset(a.id, false); p.storyAsk = 'earth';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.deepEqual(p.earth.market, {});
    assert.equal(p.bag.lemoDiary, 1, '重置不收回日記');
    if (!p.story.market55) { store.setPlayerTile(a.id, 55); assert.equal(store.finishEarthStory(a.id, 'market55').diary, false, '已經有日記就不再給'); }
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島第 3 批（2026-12-08）：第 65 格購物清單的狀態——拿、放回、數量改了自動取消勾勾、只有數量剛好才能勾、做清單比對、存檔清乾淨', () => {
  const S = G.SHOP_LIST;
  assert.deepEqual(S.ORDER.map(o => [o.id, o.need]), [['carrot', 2], ['potato', 3], ['tomato', 2], ['egg', 4], ['milk', 1]], '小莉要的 5 樣（原稿十一）');
  assert.equal(S.CHOICES.length, 8, '從 8 樣食材裡挑');
  S.ORDER.forEach(o => assert.ok(S.CHOICES.includes(o.id)));
  // 做清單：比對少寫、不用買、數量不對
  let c = S.compare([{ id: 'carrot', need: 2 }, { id: 'apple', need: 1 }, { id: 'egg', need: 3 }]);
  assert.deepEqual([c.missing, c.wrong, c.qty, c.ok], [['potato', 'tomato', 'milk'], ['apple'], ['egg'], false]);
  assert.equal(S.compare(S.ORDER.map(o => ({ ...o }))).ok, true);
  // 採買
  const st = S.create(); st.list = S.ORDER.map(o => ({ ...o }));
  assert.deepEqual(S.check(st, 'milk'), { ok: false, why: 'less' }, '還沒拿不能勾');
  S.take(st, 'milk');
  assert.deepEqual(S.check(st, 'milk'), { ok: true, why: '' });
  assert.deepEqual(S.take(st, 'milk'), { ok: true, unchecked: true }, '多拿一個：勾勾自動取消');
  assert.equal(st.checked.milk, undefined);
  assert.deepEqual(S.check(st, 'milk'), { ok: false, why: 'more' }, '拿太多不能勾');
  assert.deepEqual(S.put(st, 'milk'), { ok: true, unchecked: false }, '放回一個');
  S.check(st, 'milk');
  assert.deepEqual(S.put(st, 'milk'), { ok: true, unchecked: true }, '放回：勾勾也取消');
  assert.equal(st.basket.milk, undefined, '放回到 0 個就從購物籃拿掉');
  assert.deepEqual(S.put(st, 'milk'), { ok: false, unchecked: false }, '購物籃沒有就不能放回');
  assert.deepEqual(S.check(st, 'apple'), { ok: false, why: 'not-list' });
  S.take(st, 'apple');
  for (let i = 0; i < 2; i++) S.take(st, 'carrot');
  S.check(st, 'carrot');
  let g = S.progress(st);
  assert.deepEqual([g.done, g.left, g.extra, g.all], [['carrot'], ['potato', 'tomato', 'egg', 'milk'], ['apple'], false], '進度照實際採買');
  S.ORDER.forEach(o => { while ((st.basket[o.id] || 0) < o.need) S.take(st, o.id); S.check(st, o.id); });
  assert.equal(S.progress(st).all, false, '多拿了蘋果還不算完成');
  S.put(st, 'apple');
  assert.equal(S.progress(st).all, true);
  for (let i = 0; i < 12; i++) S.take(st, 'tomato');
  assert.equal(st.basket.tomato, S.MAX, '一樣最多 9 個');
  // 存檔清乾淨：壞掉的欄位丟掉、數量不對的勾勾拿掉、清單不對就回到做清單
  assert.equal(S.clean(null), null);
  assert.equal(S.clean({ list: 'x' }), null);
  const v = S.clean({ phase: 'shop', list: S.ORDER.map(o => ({ ...o })).concat([{ id: 'zzz', need: 2 }]), basket: { carrot: 2, egg: 1, zzz: 3, milk: -1 }, checked: { carrot: true, egg: true }, distracted: 1 });
  assert.deepEqual([v.phase, v.list.length, v.basket, v.checked, v.distracted], ['shop', 5, { carrot: 2, egg: 1 }, { carrot: true }, true]);
  assert.equal(S.clean({ phase: 'check', list: [{ id: 'carrot', need: 2 }] }).phase, 'make', '清單不完整：回到做清單');
});

test('土島第 3 批（2026-12-08，預覽；12-19 拆開）：第 59 格陸龜奶奶結帳（⭐3），第 65 格做清單＋採買（進度可以存、⭐3、小板板（二）只給一次）；都不算劇情日', () => {
  assert.deepEqual([G.STORIES.market65.tile, G.STORIES.market65.gate, G.STORIES.list65.tile, G.STORIES.list65.gate], [59, true, 65, true]);
  assert.ok(G.storiesOf('earth').indexOf('market65') < G.storiesOf('earth').indexOf('list65'), '陸龜奶奶在前面');
  const { store, a, push } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    delete p.earth.list;
    assert.equal(store.getPlayer(a.id).earth.list, null, '舊存檔補上清單進度 null');
    p.island = 'earth'; p.bag.d6 = 20; p.bag.shield = 0;
    ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55'].forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 56);
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 59, '第 59 格走到就停');
    assert.equal(store.waterTaskHere(a.id), 'market65');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「萊莫的超市：陸龜奶奶來買東西」/);
    const s1 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'market65'), { first: true, pass: false, diary: false, board2: false });
    assert.equal(store.getStarBalance(a.id) - s1, 3, '陸龜奶奶 ⭐3');
    assert.equal(store.fireRestToday(a.id), false, '不算劇情日');
    assert.equal(store.setEarthList(a.id, { list: [] }), false, '不在第 65 格不能存');
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 65, '第 65 格走到就停');
    assert.equal(store.waterTaskHere(a.id), 'list65');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「萊莫的購物清單」/);
    assert.equal(store.setEarthList(a.id, { phase: 'shop', list: G.SHOP_LIST.ORDER, basket: { egg: 2 }, checked: {} }), true);
    assert.deepEqual(store.getPlayer(a.id).earth.list.basket, { egg: 2 }, '存了清單進度');
    const s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'list65'), { first: true, pass: false, diary: false, board2: true });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '清單 ⭐3');
    assert.equal(p.earth.list, null, '完成清掉清單進度');
    assert.equal(store.fireRestToday(a.id), false, '不算劇情日');
    assert.equal(p.bag.lemoBoard2, 1, '小板板（二）放進背包');
    push(face(1)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 66, '完成後可以往前');
    store.answerStoryReset(a.id, false); p.storyAsk = 'earth';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.equal(p.bag.lemoBoard2, 1, '重置不收回');
    store.setPlayerTile(a.id, 65);
    p.story.market65 = '2026-11-01';
    assert.equal(store.finishEarthStory(a.id, 'list65').board2, false, '已經有就不再給');
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});
test('土島第 65 格拆開（2026-12-19）：舊存檔——做完第 1 天（清單）的，陸龜奶奶算完成＋補小板板（二）；已經走過第 59 格的也算完成；只轉一次', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.island = 'earth'; p.story.list65 = '2026-11-02'; delete p.story.market65; p.bag.lemoBoard2 = 0; delete p.earth.s59;
  const q = store.getPlayer(a.id);
  assert.equal(q.story.market65, '2026-11-02', '第 1 天做完：陸龜奶奶算完成（不補星星）');
  assert.equal(q.bag.lemoBoard2, 1, '補小板板（二）');
  delete q.story.list65; delete q.story.market65; q.pos = 62; delete q.earth.s59;
  assert.ok(store.getPlayer(a.id).story.market65, '已經過了第 59 格：算完成');
  assert.equal(store.getPlayer(a.id).story.list65, undefined, '第 65 格還要做');
  const r = store.getPlayer(a.id); delete r.story.market65; r.pos = 62;
  assert.equal(store.getPlayer(a.id).story.market65, undefined, '只轉一次');
});

test('土島拆天（2026-12-10）：拆天以前的舊存檔——第 65、78 格做完的兩天都算完成；料理教室做到第 3 步以後，第 1 天算完成；只轉一次', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.story.market65 = '2026-11-01'; p.earth.cook = { done: 4 }; delete p.earth.split; delete p.earth.oneDay;
  const q = store.getPlayer(a.id);
  assert.deepEqual([q.story.list65, q.story.cookPrep, q.story.cookClass, q.earth.oneDay, q.earth.split], [undefined,   // 2026-12-19 第 65 格拆開後陸龜奶奶（market65）在第 59 格，不再補 list65
 store.today(), undefined, { list: true, cook: false, resto: false, trip: false }, true]);
  const b = store.addChild({ name: 'B' }), pb = store.getPlayer(b.id);
  pb.story.cookClass = '2026-11-02'; delete pb.earth.split;
  assert.deepEqual([store.getPlayer(b.id).story.cookPrep, store.getPlayer(b.id).earth.oneDay.cook], ['2026-11-02', true]);
  pb.story = { market65: '2026-11-03' };
  assert.equal(store.getPlayer(b.id).story.list65, undefined, '只轉一次（新規則下第 2 天完成不會補第 1 天）');
});

test('萊莫的小板板創作（2026-12-09）：「我的提醒」手繪＋貼紙存在 boardArt[1／2]；壞掉的清掉；舊存檔補 {}；重置任務不清', () => {
  const C = G.BOARD_ART.clean, png = 'data:image/png;base64,AAAA';
  assert.deepEqual([C(null), C('x'), C({}), C({ d: 'data:image/jpeg;base64,AA', s: [] })], [null, null, null, null], '沒畫也沒貼＝沒有');
  assert.deepEqual(C({ d: png, s: [[1, 20.04, 130], [9, 1, 1], [2.5, 1, 1], ['x', 1, 1], [0, 'a', 1], [7, -5, 50]] }), { d: png, s: [[1, 20, 100], [7, 0, 50]] }, '貼紙編號 0～7、位置夾在 0～100');
  assert.equal(C({ d: png + 'A'.repeat(G.BOARD_ART.DLEN), s: [[0, 1, 1]] }).d, '', '手繪圖太大就不存');
  assert.equal(C({ s: Array.from({ length: 12 }, () => [0, 5, 5]) }).s.length, G.BOARD_ART.MAX, '最多 8 張');
  assert.deepEqual([C({ c: 'beluga' }), C({ c: '不存在', s: [] }), C({ d: png, s: [], c: 'lemo2' })], [{ d: '', s: [], c: 'beluga' }, null, { d: png, s: [], c: 'lemo2' }], '第 4 格角色：名單內的才存');
  assert.deepEqual(G.BOARD_ART.CHARS.slice(0, 5), ['lemo', 'lemo2', 'nini', 'axiang', 'xiaoli'], '土島角色在前');
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  delete p.boardArt;
  assert.deepEqual(store.getPlayer(a.id).boardArt, {}, '舊存檔補上 {}');
  assert.deepEqual(store.boardChars(a.id), ['lemo', 'lemo2'], '還沒遇過其他角色：只有萊莫兩張');
  p.story.earthBase = p.story.feed = p.story.farm = '2026-11-01'; p.islandClears.fire = 1;
  assert.deepEqual(store.boardChars(a.id), ['lemo', 'lemo2', 'nini', 'beluga', 'lolo', 'otis', 'mis', 'rumo', 'dongdong', 'igni'], '遇過的才出現；火島通關＝火島角色都遇過');
  p.story = {}; p.islandClears = {};
  assert.equal(store.setBoardArt(a.id, 2, { d: png, s: [[3, 50, 50]] }), true);
  assert.deepEqual(store.getPlayer(a.id).boardArt, { 2: { d: png, s: [[3, 50, 50]] } });
  assert.throws(() => store.setBoardArt(a.id, 3, { d: png, s: [] }), /沒有這塊小板板/);
  p.boardArt[1] = { d: '壞掉', s: 'x' };
  assert.equal(store.getPlayer(a.id).boardArt[1], undefined, '壞掉的清掉');
  store.setBoardArt(a.id, 2, null);
  assert.deepEqual(store.getPlayer(a.id).boardArt, {}, '清空');
  store.setBoardArt(a.id, 1, { s: [[0, 10, 10]] });
  p.island = 'earth'; p.storyAsk = 'earth';
  store.answerStoryReset(a.id, true);
  assert.deepEqual(store.getPlayer(a.id).boardArt[1].s, [[0, 10, 10]], '重置任務不清（紀念品）');
});

test('土島第 4 批（2026-12-09，預覽；12-10 拆 2 天）：第 78 格第 1 天確認食材到切菜、第 2 天下鍋到清潔；做到第幾步可以存（兩天都能存）；每天 ⭐3、第 1 天劇情日', () => {
  assert.deepEqual([G.STORIES.cookPrep.tile, G.STORIES.cookClass.island, G.STORIES.cookClass.tile, G.STORIES.cookClass.gate], [78, 'earth', 78, true]);
  assert.deepEqual(G.COOK.STEPS, ['pick', 'wash', 'cut', 'pot', 'boil', 'serve', 'clean'], '蔬菜湯 7 步');
  assert.deepEqual([G.COOK.clean(null), G.COOK.clean({ done: 0 }), G.COOK.clean({ done: 3.7 }), G.COOK.clean({ done: 99 }), G.COOK.clean({ done: 'x' }), G.COOK.clean('壞掉')],
    [null, null, { done: 3 }, { done: 6 }, null, null], '存檔清乾淨：0 步或壞掉的當作沒有，最多記到第 6 步');
  const { store, a, big, push, setDate } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    delete p.earth.cook;
    assert.equal(store.getPlayer(a.id).earth.cook, null, '舊存檔補上料理進度 null');
    p.island = 'earth'; p.bag.d6 = 20; p.bag.shield = 0;
    ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65'].forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 75);
    assert.equal(store.setEarthCook(a.id, { done: 2 }), false, '不在第 78 格不能存');
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 78, '第 78 格走到就停');
    assert.equal(store.waterTaskHere(a.id), 'cookPrep');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「小莉的料理教室（第 1 天）」/);
    assert.equal(store.setEarthCook(a.id, { done: 2 }), true);
    assert.deepEqual(store.getPlayer(a.id).earth.cook, { done: 2 }, '存了做到第 2 步');
    store.setEarthCook(a.id, { done: 3 });
    const s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'cookPrep'), { first: true, pass: false, diary: false, board2: false, rest: true });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '第 1 天 ⭐3');
    assert.deepEqual(p.earth.cook, { done: 3 }, '第 1 天完成：進度留著，第 2 天從下鍋接著做');
    assert.throws(() => store.rollDice(a.id, 'd6'), /今天的劇情冒險已經完成了/, '劇情日');
    setDate('2026-11-07T10:00:00');
    store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.waterTaskHere(a.id), 'cookClass');
    assert.equal(store.setEarthCook(a.id, { done: 5 }), true, '第 2 天也能存');
    const s1 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'cookClass'), { first: true, pass: false, diary: false, board2: false });
    assert.equal(store.getStarBalance(a.id) - s1, 3, '第 2 天 ⭐3');
    assert.equal(p.earth.cook, null, '完成後清掉進度');
    push(face(1)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 79, '完成後可以往前');
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('小小職人：萊莫超市打工（2026-12-12）：第 65 格做完、停在超市格才開放；所有職業每天 1 次、萊莫隨機指派 2 種（整理貨架、小店員）、做完 8 元島嶼幣（12-20 改 10 元）；重新載入還在；小店員不再給星', () => {
  const { store, a, big, setDate, storage } = p3Store();
  const p = store.getPlayer(a.id);
  assert.equal(typeof store.finishClerk, 'undefined', '超市小店員併進打工（不再有 ⭐5）');
  delete p.job; delete p.jobCount;
  assert.deepEqual([store.getPlayer(a.id).job, store.getPlayer(a.id).jobCount], [null, { market: 0, resto: 0, train: 0, fish: 0, gearmom: 0, pilot: 0, diver: 0, miner: 0, gemcut: 0, builder: 0 }], '舊存檔補上預設');
  assert.deepEqual(store.getPlayer(a.id).tools, [], '2026-12-20 小小職人工具：舊存檔補空陣列');
  assert.deepEqual([G.JOB.PLACES.market.pay, G.JOB.PLACES.market.tiles, G.JOB.PLACES.market.kinds], [10, [50, 55, 59, 65], ['shelf', 'clerk']]);
  const at = (n) => { p.pos = n; p.tileId = ''; };
  if (!G.BOARDS.earth) G.registerBoard('earth', G.buildEarth());
  p.island = 'earth'; at(55);
  assert.deepEqual(store.jobState(a.id, 'market'), { open: false, here: true, lobby: false, own: true, ready: true, lv: store.jobState(a.id, 'market').lv, done: false, kind: null, pay: 10, coins: 0 }, '第 65 格還沒做完：不開放');
  assert.throws(() => store.startJob(a.id, 'market'), /還不能在萊莫超市打工/);
  p.story.list65 = '2026-11-01';
  p.island = 'fire';
  assert.equal(store.jobState(a.id, 'market').open, false, '不在土島');
  p.island = 'earth'; at(60);
  assert.equal(store.jobState(a.id, 'market').here, false, '不是超市格');
  at(65);
  assert.throws(() => store.payJob(a.id), /還沒開始打工/);
  const kind = store.startJob(a.id, 'market');
  assert.ok(['shelf', 'clerk'].includes(kind));
  assert.equal(store.startJob(a.id, 'market'), kind, '同一天再打開：工作不會換');
  assert.equal(store.jobState(a.id, 'market').kind, kind);
  const s0 = store.getStarBalance(a.id), n0 = p.earth.clerk.n;
  assert.deepEqual(store.payJob(a.id), { pay: 10, coins: 10, kind }, '做完：島嶼幣 +10');
  assert.equal(store.getStarBalance(a.id), s0, '不給星星');
  assert.equal(p.earth.clerk.n, n0 + (kind === 'clerk' ? 2 : 0), '小店員：接過幾位客人照記');
  assert.throws(() => store.payJob(a.id), /已經領過/);
  assert.throws(() => store.startJob(a.id, 'market'), /今天打過工了/);
  assert.equal(store.jobState(a.id, 'market').done, true);
  const q = new Store({ storage, seed: false, now: () => new Date('2026-11-06T12:00:00') }).getPlayer(a.id);
  assert.deepEqual([q.coins, q.job.paid, q.job.kind, q.jobCount.market], [10, true, kind, 1], '存檔讀回來還在');
  setDate('2026-11-07T10:00:00');
  store.recordItem(a.id, big.id); store.settleToday(a.id);
  assert.equal(store.jobState(a.id, 'market').done, false, '隔天又可以打工');
  store.startJob(a.id, 'market'); store.payJob(a.id);
  assert.deepEqual([store.getPlayer(a.id).coins, store.getPlayer(a.id).jobCount.market], [20, 2]);
  p.job = { date: '2026-11-07', place: 'market', kind: 'tidy', paid: true };
  assert.equal(store.getPlayer(a.id).job.kind, 'shelf', '版本 432 的整理放錯 → 整理貨架');
  p.job = { date: '2026-11-07', place: 'mars', kind: 'shelf' };
  assert.equal(store.getPlayer(a.id).job, null, '壞掉的值清掉');
});

test('小小職人第 2a 批（2026-12-20）：五島全通後冒險大廳入口；超市、火島小小駕駛、小小漁夫、小齒媽媽幫手都 10 元；不用在那座島；所有職業每天 1 次；小齒起床要做過金島頁才抽得到', () => {
  const { store, a, big, setDate } = p3Store();
  const p = store.getPlayer(a.id);
  assert.deepEqual(['market', 'train', 'fish', 'gearmom'].map((k) => [G.JOB.PLACES[k].pay, G.JOB.PLACES[k].lobby]), [[10, true], [10, true], [10, true], [10, true]]);
  assert.equal(G.JOB.PAY, 10);
  assert.equal(G.JOB.PLACES.resto.lobby, undefined, '餐廳打工之後併進我的餐廳，不放大廳');
  assert.deepEqual(G.JOB.MENU.map((g) => g.island), ['earth', 'fire', 'water', 'gold', 'wood'], '照島分組');
  assert.equal(G.JOB.MENU.reduce((n, g) => n + g.jobs.length, 0), 9, '9 種職業（5 種要買工具，2b 批）');
  assert.deepEqual(store.proState(a.id), { show: false, can: false, why: '五島全通後開放', paidPlace: null, coins: 0 }, '還沒五島全通：沒有入口');
  assert.throws(() => store.startJob(a.id, 'train', true), /還不能在火山隧道快車打工/);
  p.allClear = true; p.island = 'wood'; p.pos = 3;
  assert.deepEqual(store.proState(a.id), { show: true, can: true, why: '', paidPlace: null, coins: 0 });
  assert.equal(store.jobState(a.id, 'fish').lobby, true, '不用在水島');
  assert.throws(() => store.startJob(a.id, 'fish'), /還不能/, '不是從大廳進：照舊要在那座島的格子');
  assert.equal(store.startJob(a.id, 'fish', true), 'fish');
  assert.equal(store.startJob(a.id, 'gearmom', true), 'meal', '金島頁還沒幫小齒起床：只會抽到陪吃飯');
  assert.equal(store.startJob(a.id, 'train', true), 'train', '換別的工作也可以（今天還沒領薪水）');
  assert.deepEqual(store.payJob(a.id), { pay: 10, coins: 10, kind: 'train' });
  assert.equal(store.getPlayer(a.id).jobCount.train, 1);
  assert.deepEqual(store.proState(a.id), { show: true, can: false, why: '今天打過工了，明天再來', paidPlace: 'train', coins: 10 });
  assert.throws(() => store.startJob(a.id, 'market', true), /今天打過工了/, '所有職業合起來每天 1 次');
  setDate('2026-11-07T10:00:00');
  assert.equal(store.proState(a.id).why, '先進入今日冒險', '隔天要先進入今日冒險');
  store.recordItem(a.id, big.id); store.settleToday(a.id);
  p.story.trip4 = '2026-11-01';
  const kinds = new Set();
  for (let d = 10; d < 30; d++) { setDate('2026-11-' + d + 'T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id); kinds.add(store.startJob(a.id, 'gearmom', true)); }
  assert.deepEqual([...kinds].sort(), ['meal', 'wake'], '做過金島頁：吃飯、起床都會抽到');
});

test('小小職人第 2b 批（2026-12-20）：5 種職業要先買工具（每樣 50 元、永久）；礦工／寶石工／樹屋工還要做過那格任務；打工只玩 1 關（lv 每天固定 0～2）；所有職業每天 1 次、10 元', () => {
  const { store, a, big, setDate, storage } = p3Store();
  const p = store.getPlayer(a.id);
  assert.deepEqual(Object.keys(G.JOB.TOOLS).map((t) => G.JOB.TOOLS[t].job), ['pilot', 'diver', 'miner', 'gemcut', 'builder']);
  assert.equal(G.JOB.TOOL_PRICE, 50);
  assert.deepEqual(['pilot', 'diver', 'miner', 'gemcut', 'builder'].map((k) => [G.JOB.PLACES[k].pay, G.JOB.PLACES[k].lobby, !!G.JOB.PLACES[k].tool]), Array(5).fill([10, true, true]));
  assert.deepEqual(store.buyTool(a.id, 'flightCap'), { ok: false, why: 'locked' }, '五島全通前不能買');
  p.allClear = true; p.island = 'earth'; p.pos = 3;
  assert.deepEqual(store.buyTool(a.id, 'flightCap'), { ok: false, why: 'coins' }, '島幣不夠');
  assert.deepEqual(store.buyTool(a.id, 'nope'), { ok: false, why: 'locked' });
  const st = store.jobState(a.id, 'pilot');
  assert.deepEqual([st.own, st.ready, st.lobby], [false, true, false], '沒有飛行帽：不能打工');
  assert.throws(() => store.startJob(a.id, 'pilot', true), /還不能在飛行學院打工/);
  p.coins = 120;
  assert.deepEqual(store.buyTool(a.id, 'flightCap'), { ok: true, coins: 70 });
  assert.deepEqual(store.buyTool(a.id, 'flightCap'), { ok: false, why: 'own' }, '買過不能再買');
  assert.deepEqual(store.getPlayer(a.id).tools, ['flightCap']);
  assert.equal(store.jobState(a.id, 'pilot').lobby, true);
  assert.ok(['flight1', 'flight2', 'flight3'].includes(store.startJob(a.id, 'pilot', true)), '飛行學院三項訓練隨機一項');
  // 礦工：買了礦燈、還沒做過第 30 格 → 不能打工
  assert.deepEqual(store.buyTool(a.id, 'mineLamp'), { ok: true, coins: 20 });
  delete p.story.rail;
  assert.deepEqual([store.jobState(a.id, 'miner').own, store.jobState(a.id, 'miner').ready, store.jobState(a.id, 'miner').lobby], [true, false, false]);
  assert.throws(() => store.startJob(a.id, 'miner', true), /還不能在金島礦場打工/);
  p.story.rail = '2026-11-01';
  assert.equal(store.startJob(a.id, 'miner', true), 'rail');
  const lv = store.jobState(a.id, 'miner').lv;
  assert.ok(lv >= 0 && lv <= 2 && store.jobState(a.id, 'miner').lv === lv, '今天第幾關固定');
  assert.deepEqual(store.payJob(a.id), { pay: 10, coins: 30, kind: 'rail' });
  assert.equal(store.getPlayer(a.id).jobCount.miner, 1);
  assert.throws(() => store.startJob(a.id, 'pilot', true), /今天打過工了/, '所有職業合起來每天 1 次');
  assert.ok(store.data.adventure.itemLog.some((x) => x.item === 'tool:flightCap' && x.action === 'grant'), '道具紀錄');
  // 重新載入還在
  assert.deepEqual(new Store({ storage, seed: false, now: () => new Date('2026-11-06T12:00:00') }).getPlayer(a.id).tools, ['flightCap', 'mineLamp']);
  setDate('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
  assert.equal(store.proState(a.id).can, true, '隔天可以再打工');
});

test('小小職人：綠洲餐廳打工（2026-12-12）：第 95 格三天做完、停在第 95 格才開放；和超市合起來每天 1 次；小莉隨機指派（外場服務生、廚房幫手、收拾清潔）；做完 10 元島嶼幣', () => {
  const { store, a, big, setDate } = p3Store();
  const p = store.getPlayer(a.id);
  assert.deepEqual([G.JOB.PLACES.resto.pay, G.JOB.PLACES.resto.tiles, G.JOB.PLACES.resto.after, G.JOB.PLACES.resto.kinds], [10, [95], 'resto3', ['waiter', 'kitchen', 'clean']]);
  assert.deepEqual([G.JOB.KIND_NAME.waiter, G.JOB.KIND_NAME.clean], ['外場服務生', '收拾清潔']);
  const at = (n) => { p.pos = n; p.tileId = ''; };
  if (!G.BOARDS.earth) G.registerBoard('earth', G.buildEarth());
  p.island = 'earth'; at(95);
  assert.equal(store.jobState(a.id, 'resto').open, false, '第 95 格第 3 天還沒做完：不開放');
  assert.throws(() => store.startJob(a.id, 'resto'), /還不能在綠洲餐廳打工/);
  p.story.resto3 = '2026-11-01';
  assert.deepEqual(store.jobState(a.id, 'resto'), { open: true, here: true, lobby: false, own: true, ready: true, lv: store.jobState(a.id, 'resto').lv, done: false, kind: null, pay: 10, coins: 0 });
  assert.equal(store.jobState(a.id, 'market').here, false, '第 95 格不是超市格');
  const kind = store.startJob(a.id, 'resto');
  assert.ok(['waiter', 'kitchen', 'clean'].includes(kind));
  assert.equal(store.startJob(a.id, 'resto'), kind, '同一天再打開：工作不會換');
  assert.deepEqual(store.payJob(a.id), { pay: 10, coins: 10, kind }, '做完：島嶼幣 +10');
  assert.equal(store.getPlayer(a.id).jobCount.resto, 1);
  p.story.list65 = '2026-11-01'; at(65);
  assert.equal(store.jobState(a.id, 'market').done, true, '和超市合起來每天 1 次');
  assert.throws(() => store.startJob(a.id, 'market'), /今天打過工了/);
  setDate('2026-11-07T10:00:00');
  store.recordItem(a.id, big.id); store.settleToday(a.id);
  at(95);
  assert.equal(store.jobState(a.id, 'resto').done, false, '隔天又可以打工');
  p.job = { date: '2026-11-07', place: 'resto', kind: 'kitchen' };
  assert.equal(store.getPlayer(a.id).job.kind, 'kitchen', '廚房幫手（第 2 批）是合法的工作');
  p.job = { date: '2026-11-07', place: 'resto', kind: 'cook' };
  assert.equal(store.getPlayer(a.id).job, null, '不認得的工作清掉');
});

test('土島第 5 批（2026-12-11，預覽）：第 95 格綠洲餐廳拆 3 天——準備清單 1～4、5～7 項、試營運；每天 ⭐3、第 1、2 天劇情日、第 2 天神奇骰子 ×1；進度可以存；重玩連著演', () => {
  assert.deepEqual([G.STORIES.resto1.tile, G.STORIES.resto2.tile, G.STORIES.resto3.tile, G.STORIES.resto3.gate], [95, 95, 95, true]);
  assert.deepEqual([G.RESTO.ITEMS.length, G.RESTO.DAY, G.RESTO.TRIAL.length], [7, [4, 7], 3], '準備清單 7 項、第 1 天到第 4 項、第 2 天到第 7 項；試營運 3 段');
  assert.deepEqual([G.RESTO.clean(null), G.RESTO.clean({ done: 0, t: 0 }), G.RESTO.clean({ done: 2.6 }), G.RESTO.clean({ done: 99, t: 99 }), G.RESTO.clean({ done: 'x', t: 1 }), G.RESTO.clean('壞掉')],
    [null, null, { done: 2, t: 0 }, { done: 7, t: 3 }, { done: 0, t: 1 }, null], '存檔清乾淨');
  const { store, a, big, push, setDate } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    delete p.earth.resto;
    assert.equal(store.getPlayer(a.id).earth.resto, null, '舊存檔補上餐廳進度 null');
    p.island = 'earth'; p.bag.d6 = 20; p.bag.shield = 0; p.bag.magicDice = 0;
    ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass'].forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 92);
    assert.equal(store.setEarthResto(a.id, { done: 1 }), false, '不在第 95 格不能存');
    push(face(6)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 95, '第 95 格走到就停');
    assert.equal(store.waterTaskHere(a.id), 'resto1');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「綠洲餐廳（第 1 天）」/);
    assert.equal(store.setEarthResto(a.id, { done: 2 }), true);
    assert.deepEqual(p.earth.resto, { done: 2, t: 0 }, '存了做到第 2 項');
    const s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'resto1'), { first: true, pass: false, diary: false, board2: false, rest: true });
    assert.equal(store.getStarBalance(a.id) - s0, 3, '第 1 天 ⭐3');
    assert.deepEqual(p.earth.resto, { done: 4, t: 0 }, '第 1 天完成：第 2 天從第 5 項開始');
    assert.equal(store.fireRestToday(a.id), true, '第 1 天是劇情日');
    assert.throws(() => store.rollDice(a.id, 'd6'), /今天的劇情冒險已經完成了/);
    setDate('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.waterTaskHere(a.id), 'resto2');
    const s1 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'resto2'), { first: true, pass: false, diary: false, board2: false, dice: true, rest: true });
    assert.deepEqual([store.getStarBalance(a.id) - s1, p.bag.magicDice, p.earth.resto, store.fireRestToday(a.id)], [3, 1, { done: 7, t: 0 }, true], '第 2 天 ⭐3＋神奇骰子 ×1、劇情日');
    setDate('2026-11-08T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.waterTaskHere(a.id), 'resto3');
    store.setEarthResto(a.id, { done: 7, t: 2 });
    assert.deepEqual(p.earth.resto, { done: 7, t: 2 }, '試營運做到哪一段也能存');
    const s2 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'resto3'), { first: true, pass: false, diary: false, board2: false });
    assert.deepEqual([store.getStarBalance(a.id) - s2, p.earth.resto, p.earth.oneDay.resto, store.fireRestToday(a.id)], [3, null, true, false], '第 3 天 ⭐3、清掉進度、不是劇情日');
    push(face(1)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 96, '完成後可以往前');
    // 重玩（任務重置後）：不算劇情日，神奇骰子照給（同火島第 80 格）
    store.setPlayerTile(a.id, 95); ['resto1', 'resto2', 'resto3'].forEach((k) => { delete p.story[k]; });
    assert.equal(store.finishEarthStory(a.id, 'resto1').rest, undefined, '重玩第 1 天不算劇情日');
    assert.equal(store.finishEarthStory(a.id, 'resto2').dice, true);
    assert.equal(store.fireRestToday(a.id), false);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});
test('土島第 97 格開幕大餐尋寶書（2026-12-13）：只用 6 面骰、目標食材一定停、超過停在終點、撿島嶼幣、退後 2 格／防護罩、小遊戲算每天 1 次、翻頁；木島頁開場要先演；下一頁還沒做好就照舊走', () => {
  const { store, a, big, setDate } = p3Store();
  const push = (...v) => { store.random = () => (v.length ? v.shift() : 0); };
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    assert.deepEqual([G.BOOK.END, G.BOOK.PAGES.map((q) => q.story), G.BOOK.PAGES.map((q) => q.target), [0, 1, 2, 3].map(G.BOOK.targetOf)], [15, ['trip1', 'trip2', 'trip3', 'trip4'], [10, 8, 7, 10], [10, 8, 7, 10]], '目標食材格：最靠近圖上紅圈的那一格');
    assert.deepEqual([0, 2, 6, 8, 10, 12, 13, 15, 4].map((n) => G.BOOK.tileType(0, n)), ['start', 'coin', 'back', 'coin', 'target', 'back', 'mg', 'end', 'line'], '火島頁的格子');
    assert.deepEqual([8, 10, 11].map((n) => G.BOOK.tileType(3, n)), ['line', 'target', 'back'], '金島頁的格子');
    const p = store.getPlayer(a.id);
    p.island = 'earth'; p.bag.d6 = 20; p.bag.shield = 0;
    ['earthBase', 'flight1', 'flight2', 'flight3', 'lemoMeet', 'market50', 'market55', 'list65', 'market65', 'cookPrep', 'cookClass', 'resto1', 'resto2', 'resto3'].forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 95);
    assert.equal(store.bookPage(a.id), -1, '不在第 97 格不用尋寶書');
    assert.throws(() => store.bookRoll(a.id), /現在不能用尋寶書/);
    push(face(2)); store.rollDice(a.id, 'd6');
    assert.deepEqual([p.pos, store.bookPage(a.id), store.waterTaskHere(a.id)], [97, 0, 'trip1'], '第 97 格走到就停、打開火島頁');
    assert.throws(() => store.rollDice(a.id, 'd6'), /尋寶書上只能用 6 面骰/);
    assert.throws(() => store.rollDice(a.id, 'd12'), /尋寶書上只能用 6 面骰/);
    assert.throws(() => store.bookRoll(a.id), /先看完這一頁的開場/);
    assert.equal(store.bookArrive(a.id), true);
    // 第 1 天（已經用了 1 次骰子走到第 97 格）：撿到 6 枚島嶼幣、退後 2 格
    const c0 = p.coins, d0 = p.bag.d6;
    push(face(2), face(2, 2));
    let r = store.bookRoll(a.id);
    assert.deepEqual([r.from, r.to, r.path, r.event, p.coins - c0, p.bag.d6, p.pos], [0, 2, [1, 2], { type: 'coin', n: 2, coins: 6 }, 6, d0 - 1, 97], '第 2 格：島嶼幣 +6（2026-12-20 改 3～6 元），棋子還在主地圖第 97 格');
    push(face(4)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event, store.bookState(a.id).pos], [6, { type: 'back', n: 6, to: 4 }, 4], '第 6 格：退後 2 格到第 4 格（不觸發第 4 格）');
    assert.equal(store.getRollsLeft(a.id), 0, '今天 3 次用完');
    assert.throws(() => store.bookRoll(a.id), /今天已經擲了 3 次骰子/);
    setDate('2026-11-07T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    push(face(5)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event], [9, { type: 'line', n: 9 }], '第 9 格：沿路短句');
    push(face(6)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.path, r.event.type], [10, [10], 'target'], '走過第 10 格一定停（9＋6＝15 → 停在 10）');
    assert.throws(() => store.bookRoll(a.id), /先完成這一格的目標食材/);
    const s0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishEarthStory(a.id, 'trip1'), { first: true, pass: false, diary: false, board2: false, food: 'slab' });
    assert.deepEqual([store.getStarBalance(a.id) - s0, p.earth.food, store.waterTaskHere(a.id), store.bookState(a.id).target], [3, { slab: 1 }, 'trip1', true], '⭐3、火山岩板；這一頁還沒走完，還在第 97 格');
    p.bag.shield = 1;
    push(face(2)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event, p.bag.shield, store.bookState(a.id).pos], [12, { type: 'back', n: 12, shield: true }, 0, 12], '第 12 格：防護罩擋住退後');
    setDate('2026-11-08T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    push(face(1)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type, r.event.minigame.game, store.getPendingMinigame(a.id).game, store.getPendingMinigame(a.id).book], [13, 'mg', 'lava', 'lava', 0], '第 13 格：熔岩跳跳路（算今天的小遊戲）');
    assert.throws(() => store.bookEnd(a.id), /這一頁還沒走完/);
    push(face(6)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.path, r.event], [15, [14, 15], { type: 'end', n: 15 }], '超過第 15 格停在終點');
    assert.throws(() => store.bookRoll(a.id), /這一頁走完了/);
    assert.deepEqual(store.bookEnd(a.id), { page: 1, done: false });
    assert.deepEqual([store.bookState(a.id).page, store.bookState(a.id).pos, store.bookState(a.id).arr, store.waterTaskHere(a.id)], [1, 0, 1, 'trip2'], '翻到水島頁（開場就是火島的終點，直接可以擲）');
    // 水島頁
    setDate('2026-11-09T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    store.data.adventure.minigames.push({ id: 'x', childId: a.id, date: store.today(), tile: 1, status: 'done', caught: 0, stars: 0, ts: 0 });
    push(face(6)); store.bookRoll(a.id);
    push(face(6)); r = store.bookRoll(a.id);
    assert.equal(r.event.type, 'target', '水島頁第 8 格：深海章魚');
    store.finishEarthStory(a.id, 'trip2');
    setDate('2026-11-10T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    push(face(6)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [14, 'mg'], '新的一天可以玩撈魚');
    store.data.adventure.minigames.forEach((m) => { if (m.date === store.today()) m.status = 'done'; });
    store.getPlayer(a.id).earth.book.pos = 13;
    push(face(1)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [14, 'mgDone'], '今天的小遊戲玩過了：只說一句話');
    push(face(1)); store.bookRoll(a.id);
    assert.deepEqual(store.bookEnd(a.id), { page: 2, done: false });
    // 2026-12-13 木島頁：先演開場（爬樹洞，存檔點用 tripStep）才能擲；第 7 格松鼠和榛果
    assert.deepEqual([store.bookPage(a.id), store.waterTaskHere(a.id), store.bookState(a.id).arr], [2, 'trip3', 1], '翻到木島頁，開場還沒演');
    setDate('2026-11-11T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.throws(() => store.bookRoll(a.id), /先看完這一頁的開場/);
    assert.throws(() => store.rollDice(a.id, 'd6'), /尋寶書上只能用 6 面骰/);
    assert.equal(store.setTripStep(a.id, 2), true, '爬到第 6 層存檔');
    assert.equal(p.earth.tripStep, 2);
    store.setTripStep(a.id, 0); store.bookArrive(a.id);
    push(face(6)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [6, 'line'], '木島頁第 6 格');
    push(face(3)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [7, 'target'], '走過第 7 格一定停：松鼠和榛果');
    assert.equal(store.finishEarthStory(a.id, 'trip3').food, 'nut');
    p.earth.book.pos = 14;
    push(face(4)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [15, 'end'], '第 15 格：樹冠頂層的神祕寶箱');
    assert.deepEqual(store.bookEnd(a.id), { page: 3, done: false });
    // 2026-12-14 金島頁：第 0 格走出礦洞（開場）→ 第 10 格幫小齒起床（存檔點、耐心獎勵）→ 第 15 格專機回土島，書走完
    assert.deepEqual([store.bookPage(a.id), store.waterTaskHere(a.id), store.bookState(a.id).arr, p.earth.food], [3, 'trip4', 2, { slab: 1, octo: 1, nut: 1 }], '翻到金島頁，開場還沒演');
    assert.equal(store.setWake(a.id, 2, { t: 22, refused: 1, dawdle: 0, used: { remind: 2, with: 1, play: 0, timer: 0, x: 9 }, said: 0 }), true, '刷完牙存檔');
    assert.deepEqual([p.earth.tripStep, store.getPlayer(a.id).earth.wake], [2, { t: 22, refused: 1, dawdle: 0, said: 0, used: { remind: 2, with: 1, play: 0, timer: 0 } }]);
    store.bookArrive(a.id);
    p.earth.book.pos = 8;
    setDate('2026-11-12T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    push(face(5)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [10, 'target'], '走過第 10 格一定停：小齒家');
    let st0 = store.getStarBalance(a.id);
    assert.deepEqual(store.finishWake(a.id, { t: 66, end: 'severe', refused: 6, dawdle: 1, perfect: false }), { bonus: 0, best: true }, '有拖延的嚴重遲到：沒有耐心獎勵');
    assert.deepEqual([store.getStarBalance(a.id) - st0, p.earth.tripStep, p.earth.wake, p.earth.wakeBest], [0, 4, null, { t: 66, refused: 6 }], '玩完存檔點設 4（中途離開不用再玩）');
    assert.deepEqual(store.finishWake(a.id, { t: 67, end: 'severe', refused: 7, dawdle: 0, perfect: true }), { bonus: 3, best: false }, '沒拖延、只因為小齒抗拒才嚴重遲到：⭐3 耐心獎勵');
    assert.equal(store.getStarBalance(a.id) - st0, 3);
    assert.deepEqual(store.finishWake(a.id, { t: 50, end: 'ok', refused: 0, dawdle: 0, perfect: false }), { bonus: 0, best: true }, '最早出門紀錄');
    assert.deepEqual(p.earth.wakeBest, { t: 50, refused: 0 });
    assert.equal(store.finishEarthStory(a.id, 'trip4').food, 'pearl');
    assert.deepEqual([p.earth.tripStep, p.earth.wake], [0, null]);
    assert.throws(() => store.finishWake(a.id, { t: 1 }), /現在不在金島頁/, '拿完食材就不能再領');
    p.earth.book.pos = 14;
    push(face(3)); r = store.bookRoll(a.id);
    assert.deepEqual([r.to, r.event.type], [15, 'end'], '第 15 格：小機場');
    assert.deepEqual(store.bookEnd(a.id), { page: 4, done: true }, '四頁都走完');
    // 2026-12-14 第 5 天：書走完後，第 97 格換成做黃金珍珠奶茶（gate；今天演過第 4 天，要等明天）
    assert.deepEqual([store.bookPage(a.id), store.waterTaskHere(a.id), p.earth.food], [-1, 'trip5', { slab: 1, octo: 1, nut: 1, pearl: 1 }]);
    assert.equal(store.setWake(a.id, 1, {}), false, '不在金島頁不存');
    assert.equal(store.tripWait(a.id), true, '書走完的那天先不做珍珠奶茶');
    setDate('2026-11-13T10:00:00'); store.recordItem(a.id, big.id); store.settleToday(a.id);
    assert.equal(store.tripWait(a.id), false, '隔天可以做');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「四島之旅（第 5 天）：黃金珍珠奶茶」/);
    assert.equal(store.setTripStep(a.id, 1), true, '泡好茶存檔');
    assert.equal(p.earth.tripStep, 1);
    assert.equal(store.setTripStep(a.id, 2), true, '封好杯存檔');
    st0 = store.getStarBalance(a.id);
    const r5 = store.finishEarthStory(a.id, 'trip5');
    assert.deepEqual([r5.food, r5.first, store.getStarBalance(a.id) - st0, p.earth.tripStep, p.earth.oneDay.trip], ['tea', true, 3, 0, true], '⭐3、🧋 黃金珍珠奶茶');
    assert.deepEqual([store.waterTaskHere(a.id), p.earth.food], [null, { slab: 1, octo: 1, nut: 1, pearl: 1, tea: 1 }]);
    assert.equal(store.setTripStep(a.id, 1), false, '做完就不存');
    push(face(1)); store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 98, '可以離開第 97 格');
    delete p.story.trip3; delete p.story.trip4; delete p.story.trip5;
    // 舊存檔（尋寶書之前）：做完的天數直接算翻過去的頁
    delete p.earth.book; p.earth.tripStep = 2;
    assert.deepEqual([store.getPlayer(a.id).earth.book, store.getPlayer(a.id).earth.tripStep], [{ page: 2, pos: 0, arr: 1 }, 0]);
    delete p.story.trip2; delete p.earth.book;
    assert.deepEqual(store.getPlayer(a.id).earth.book, { page: 1, pos: 0, arr: 1 }, '只做完第 1 天：從水島頁開始');
    p.earth.book = { page: 9, pos: 99, arr: 'x' };
    assert.deepEqual(store.getPlayer(a.id).earth.book, { page: 4, pos: 15, arr: -1 }, '亂掉的存檔清乾淨');
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島第 100 格正式開幕（2026-12-15）：走到就停、演完才通關（⭐3＋神祕寶箱）、存孩子排的大合照（壞資料丟掉）、看過開幕；土島成就；重置任務保留合照', () => {
  const { store, a } = p3Store();
  const push = (...v) => { store.random = () => (v.length ? v.shift() : 0); };
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; p.bag.d6 = 5;
    G.storiesOf('earth').filter((k) => k !== 'opening').forEach((k) => { p.story[k] = '2026-11-01'; });
    store.setPlayerTile(a.id, 98);
    push(face(2));
    const res = store.rollDice(a.id, 'd6');
    assert.deepEqual([p.pos, res.event.earthOpening, !!res.event.clear, store.waterTaskHere(a.id)], [100, true, false, 'opening'], '第 100 格先演開幕，還沒通關');
    assert.throws(() => store.rollDice(a.id, 'd6'), /先完成「綠洲餐廳正式開幕」/);
    const chest0 = p.bag.giftMysteryChest || 0, bal0 = store.getStarBalance(a.id);
    const ev = store.finishEarthOpening(a.id, { me: [305, 820, 0], beluga: [670, 760, 1], lemo: [2000, -5, 'x'], bad: 'x', 'no-ok': [1, 2] });
    assert.deepEqual([ev.clear.first, ev.clear.island, ev.clear.next, p.bag.giftMysteryChest - chest0, store.getStarBalance(a.id) - bal0, p.islandClears.earth], [true, 'earth', '金島', 1, 3, 1], '第一次通關：神祕寶箱 ×1、開幕 ⭐3、下一擲回金島');
    assert.deepEqual(p.earth.photo, { me: [305, 820, 0], beluga: [670, 760, 1], lemo: [1000, 0, 1] }, '合照位置存起來（超出範圍夾住、壞的丟掉）');
    assert.equal(p.earth.opened, true);
    assert.equal(store.waterTaskHere(a.id), null);
    assert.throws(() => store.finishEarthOpening(a.id), /不在綠洲餐廳正式開幕/);
    // 土島還沒正式開放：用開放旗標另外載入一份 game.js 拿土島成就
    globalThis.__cgpEarthOpen = true; delete globalThis.__cgpWaterClosed; delete require.cache[require.resolve('../js/game.js')];
    const GE = require('../js/game.js');
    delete globalThis.__cgpEarthOpen; globalThis.__cgpWaterClosed = true; delete require.cache[require.resolve('../js/game.js')];
    const ach = (id) => GE.ACHIEVEMENTS.find((x) => x.id === id);
    assert.deepEqual([ach('earthClear1').check(store, a.id), ach('earthHero').check(store, a.id), ach('fiveClear').check(store, a.id)], [true, true, false], '土島通關、土島小英雄；五島還沒全通');
    p.goldClears = 1; Object.assign(p.islandClears, { wood: 1, water: 2, fire: 1 });
    assert.equal(ach('fiveClear').check(store, a.id), true, '五島全通');
    // 任務重置：看過開幕、合照保留；重新走到第 100 格又要演
    store.data.adventure.players[a.id].storyAsk = 'earth';
    assert.equal(store.answerStoryReset(a.id, true), true);
    assert.deepEqual([p.story.opening, store.getPlayer(a.id).earth.opened, store.getPlayer(a.id).earth.photo.me], [undefined, true, [305, 820, 0]]);
    p.earth.photo = 'x';
    assert.equal(store.getPlayer(a.id).earth.photo, null, '壞掉的合照存檔清掉');
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('島嶼幣與餐廳裝飾（2026-12-12）：3 個位置 × 3 款、每樣 24 元（2026-12-20 改 200 元）；第 95 格做完才能領送的 1 樣、買、換；重置任務不清掉', () => {
  assert.deepEqual([G.DECO.PRICE, G.COIN_RATE, Object.keys(G.DECO.SLOTS), G.DECO.SLOTS.plant.length], [200, 2, ['plant', 'wall', 'garland'], 3]);
  assert.deepEqual(G.DECO.clean({ on: { plant: 'cactus', wall: 'flags', garland: 'lights' }, own: ['cactus', 'cactus', 'lights', '亂寫'], gift: 1 }),
    { on: { plant: 'cactus', wall: null, garland: 'lights' }, own: ['cactus', 'lights'], gift: true }, '存檔清乾淨：位置對不上、沒買過的不算');
  const { store, a, storage } = p3Store();
  const p = store.getPlayer(a.id);
  delete p.coins; delete p.restoDeco;
  const q = store.getPlayer(a.id);
  assert.deepEqual([q.coins, q.restoDeco], [0, { on: { plant: null, wall: null, garland: null }, own: [], gift: false }], '舊存檔補預設值');
  assert.equal(store.giftDeco(a.id, 'monstera'), false, '第 95 格還沒做完不能領');
  assert.deepEqual(store.buyDeco(a.id, 'monstera'), { ok: false, why: 'locked' });
  q.story.resto3 = '2026-12-12';
  assert.equal(store.giftDeco(a.id, '亂寫'), false);
  assert.equal(store.giftDeco(a.id, 'monstera'), true, '領送的 1 樣');
  assert.equal(store.giftDeco(a.id, 'cactus'), false, '只送 1 樣');
  assert.deepEqual(q.restoDeco, { on: { plant: 'monstera', wall: null, garland: null }, own: ['monstera'], gift: true });
  assert.deepEqual(store.buyDeco(a.id, 'lights'), { ok: false, why: 'coins' }, '島幣不夠');
  assert.equal(store.addCoins(a.id, -1), false, '不能扣到負的');
  assert.equal(store.addCoins(a.id, 402), true);
  assert.deepEqual(store.buyDeco(a.id, 'monstera'), { ok: false, why: 'own' }, '已經有了');
  assert.deepEqual(store.buyDeco(a.id, 'lights'), { ok: true });
  assert.deepEqual(store.buyDeco(a.id, 'cactus'), { ok: true });
  assert.equal(q.coins, 2, '買 2 樣扣 400 元');
  assert.equal(q.restoDeco.on.plant, 'cactus', '買了直接擺上去');
  assert.equal(store.setDeco(a.id, 'plant', 'monstera'), true, '換回有的款式');
  assert.equal(store.setDeco(a.id, 'plant', 'sunflower'), false, '沒買過不能擺');
  assert.equal(store.setDeco(a.id, 'wall', 'lights'), false, '位置不對');
  assert.equal(store.setDeco(a.id, 'garland', null), true, '拿下來');
  assert.deepEqual(q.restoDeco.on, { plant: 'monstera', wall: null, garland: null });
  // 存檔讀回來還在
  const s2 = new Store({ storage, seed: false, now: () => new Date('2026-11-06T12:00:00') });
  const r = s2.getPlayer(a.id);
  assert.deepEqual([r.coins, r.restoDeco.own], [2, ['monstera', 'lights', 'cactus']], '存檔讀回來還在');
});

test('重新載入存檔（2026-12-12 修正）：土島進度、萊莫的小板板作品不會被洗掉', () => {
  const { store, a, storage } = p3Store();
  const p = store.getPlayer(a.id);
  p.earth.intro = true; p.earth.base = true; p.earth.resto = { done: 3, t: 2 }; p.earth.restDate = '2026-11-06';
  store.setBoardArt(a.id, 1, { d: '', s: [[1, 10, 20]] });
  store.save();
  const q = new Store({ storage, seed: false, now: () => new Date('2026-11-06T12:00:00') }).getPlayer(a.id);
  assert.deepEqual([q.earth.intro, q.earth.base, q.earth.resto, q.earth.restDate], [true, true, { done: 3, t: 2 }, '2026-11-06']);
  assert.deepEqual(q.boardArt[1].s, [[1, 10, 20]]);
});

test('爬樹洞平台排版（js/climb.js layout）：每一層都搭得到——下一層近端在支點前面、不撞牆、有容錯、最後一層對準出口', () => {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
  const ctx = { window: {}, Math };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/climb.js'), 'utf8'), ctx);
  const C = ctx.window.CGPClimb;
  for (let t = 0; t < 3000; t++) {
    const L = C.layout(12);
    assert.equal(L.length, 13);
    for (let k = 0; k < 12; k++) {
      const P = L[k], N = L[k + 1], s = N.side, px = P.x + s * (P.w / 2 - 0.035), dy = N.y - P.y;
      const near = s > 0 ? N.x - N.w / 2 : N.x + N.w / 2, far = s > 0 ? N.x + N.w / 2 : N.x - N.w / 2;
      assert.ok((near - px) * s >= C.CFG.gap[0] - 1e-9, '第 ' + k + ' 層：下一層近端在支點前面');
      assert.ok(N.x - N.w / 2 >= 0.14 - 1e-9 && N.x + N.w / 2 <= 0.86 + 1e-9, '在樹洞牆壁裡面');
      assert.ok(Math.hypot(dy, far - px) - Math.hypot(dy, near - px) > 0.03, '有容錯');
      assert.ok(Math.hypot(dy, far - px) < C.CFG.max, '最長的木棍搆得到');
    }
    assert.ok(Math.abs(L[12].x - C.CFG.HOLE_X) < 0.1, '最後一層在直井頂端出口的正下方（x=' + L[12].x.toFixed(2) + '）');
  }
});

test('爬樹洞音階（js/climb.js noteHz）：從中央 Do 開始 Do Re Mi 往上，木棍越長音越高', () => {
  const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
  const ctx = { window: {}, Math };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/climb.js'), 'utf8'), ctx);
  const C = ctx.window.CGPClimb, hz = (i) => Math.round(C.noteHz(i) * 100) / 100;
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(hz), [261.63, 293.67, 329.63, 349.23, 392, 440.01, 493.89, 523.26]);
  const max = Math.floor(C.CFG.max / C.CFG.note);
  for (let i = 1; i < max; i++) assert.ok(C.noteHz(i) > C.noteHz(i - 1), '第 ' + i + ' 個音比前一個高');
  assert.ok(max >= 10 && max <= 16, '木棍最長時大約兩個八度（' + max + ' 個音）');
});

// ---------- 2026-12-15 五島全通第 1 批（docs/earth/FIVE_ISLAND_CLEAR_SPEC.md） ----------
function fiveStore() {
  const env = p3Store();
  G.registerBoard('wood', G.buildWood()); G.registerBoard('water', G.buildWater()); G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  return env;
}
/** 換到隔天並結算（才能出發冒險） */
function nextDay(env, d) { env.setDate(d); env.store.recordItem(env.a.id, env.big.id); env.store.settleToday(env.a.id); }
function dropFive() { ['wood', 'water', 'fire', 'earth'].forEach((k) => delete G.BOARDS[k]); }

test('五島全通：開幕演完設 allClear＋稱號（只設一次）；舊存檔有 opening 補 true；存檔重開保留', () => {
  const { store, a } = fiveStore();
  try {
    const p = store.getPlayer(a.id);
    assert.deepEqual([p.allClear, p.title, p.flyDay, p.climbStarDay, p.replay], [false, '', '', '', {}], '預設值');
    G.storiesOf('earth').forEach((k) => { if (k !== 'opening') p.story[k] = '2026-12-01'; });
    p.island = 'earth'; store.setPlayerTile(a.id, 100); p.earth.book = { page: 0, pos: 0, arr: -1 };
    assert.equal(store.waterTaskHere(a.id), 'opening');
    store.finishEarthOpening(a.id, null);
    assert.deepEqual([p.allClear, p.title], [true, G.FIVE_TITLE]);
    assert.equal(G.FIVE_TITLE, '五島冒險王');
    p.title = '五島冒險王';
    const back = migrate(JSON.parse(JSON.stringify(store.data))).adventure.players[a.id];
    assert.deepEqual([back.allClear, back.title], [true, '五島冒險王'], '存檔重開保留');
    // 舊存檔：看過開幕但沒有 allClear
    delete p.allClear; p.title = '';
    assert.deepEqual([store.getPlayer(a.id).allClear, store.getPlayer(a.id).title], [true, '五島冒險王'], '舊存檔補 true');
  } finally { dropFive(); }
});

test('阿翔第 100 格專機：全通後才有；金木水火四島、每天免費 1 次、換日再用；抵達第 0 格；不重複發通關獎勵', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; store.setPlayerTile(a.id, 100);
    assert.deepEqual(store.crossRoutes(a.id), [], '還沒全通：沒有路線');
    p.allClear = true;
    assert.deepEqual(store.crossRoutes(a.id).map((r) => [r.to, r.way, r.free]), [['gold', 'pilot', true], ['wood', 'pilot', true], ['water', 'pilot', true], ['fire', 'pilot', true], ['earth', 'home', true]]);
    store.setPlayerTile(a.id, 99);
    assert.deepEqual(store.crossRoutes(a.id), [], '不在第 100 格沒有');
    assert.throws(() => store.takeRoute(a.id, 'fire', 'pilot'), /不能/);
    store.setPlayerTile(a.id, 100);
    p.islandClears.fire = 1; p.islands.fire = { laps: 0, maxReached: 100 };
    const stars = store.getStarBalance(a.id), chests = p.bag.mysteryChest;
    const r = store.takeRoute(a.id, 'fire', 'pilot');
    assert.deepEqual(r, { from: '土島', island: 'fire', name: '火島', way: 'pilot' });
    assert.deepEqual([p.island, p.pos, p.flyDay], ['fire', 0, store.today()]);
    assert.deepEqual([store.getStarBalance(a.id), p.bag.mysteryChest, p.islandClears.fire], [stars, chests, 1], '不重複發通關獎勵');
    assert.equal(p.islands.earth.maxReached, 100, '土島進度保存');
    // 回土島第 100 格：今天用過
    p.island = 'earth'; store.setPlayerTile(a.id, 100);
    assert.ok(store.crossRoutes(a.id).filter((x) => x.way === 'pilot').every((x) => x.free === false && x.cost === 300), '今天用過：改成加班 300 元');
    assert.throws(() => store.takeRoute(a.id, 'gold', 'pilot'), /明天再來/);
    nextDay(env, '2026-11-07T10:00:00');
    assert.ok(store.crossRoutes(a.id).every((x) => x.free === true && x.cost === 0), '換日可以再飛');
    assert.equal(store.takeRoute(a.id, 'gold', 'pilot').island, 'gold');
    assert.equal(store.storyResetOffer(a.id), null, '到了不問重置');
  } finally { dropFive(); }
});

test('土島第 100 格全通後只能搭阿翔專機（2026-12-20）：不能擲骰和用前進道具；回第 0 格隨時免費；免費用完加班 300 島嶼幣（不夠不扣、不改 flyDay、不限次數）', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; store.setPlayerTile(a.id, 100);
    assert.equal(store.pilotOnly(a.id), false, '還沒全通：照舊');
    G.storiesOf('earth').forEach((k) => { p.story[k] = '2026-12-01'; }); p.earth.opened = true;
    p.allClear = true; p.bag.d6 = 3; p.bag.skates = 1; store.data.adventure.rolls = [];
    assert.equal(store.pilotOnly(a.id), true);
    assert.throws(() => store.rollDice(a.id, 'd6'), /搭阿翔的專機/, '不能擲骰（拿掉擲骰回金島）');
    assert.throws(() => store.useSkates(a.id), /搭阿翔的專機/, '不能用溜冰鞋');
    assert.deepEqual([p.island, p.pos, p.bag.d6, p.bag.skates], ['earth', 100, 3, 1], '什麼都沒動');
    // 回土島第 0 格：免費、不改 flyDay
    let r = store.takeRoute(a.id, 'earth', 'home');
    assert.deepEqual([r.island, p.island, p.pos, p.flyDay], ['earth', 'earth', 0, ''], '回第 0 格');
    assert.equal(store.pilotOnly(a.id), false);
    // 第 1 次免費（記 flyDay）
    store.setPlayerTile(a.id, 100);
    r = store.takeRoute(a.id, 'gold', 'pilot');
    assert.deepEqual([r.island, r.paid, p.flyDay], ['gold', undefined, store.today()]);
    // 第 2 次：加班 300 元
    p.island = 'earth'; store.setPlayerTile(a.id, 100); p.coins = 299;
    const pr = store.crossRoutes(a.id);
    assert.deepEqual(pr.map((x) => [x.to, x.way, x.free, x.cost]), [['gold', 'pilot', false, 300], ['wood', 'pilot', false, 300], ['water', 'pilot', false, 300], ['fire', 'pilot', false, 300], ['earth', 'home', true, 0]]);
    assert.throws(() => store.takeRoute(a.id, 'wood', 'pilot'), /明天再來/, '沒說要付錢：不扣');
    assert.throws(() => store.takeRoute(a.id, 'wood', 'pilot', { pay: true }), /還差 1 元/, '不夠：不扣');
    assert.deepEqual([p.coins, p.island], [299, 'earth']);
    p.coins = 650;
    r = store.takeRoute(a.id, 'wood', 'pilot', { pay: true });
    assert.deepEqual([r.island, r.paid, p.coins, p.flyDay], ['wood', 300, 350, store.today()], '付 300、flyDay 不變');
    const log = store.data.adventure.itemLog.filter((x) => x.childId === a.id && x.item === 'coins');
    assert.deepEqual(log.map((x) => [x.qty, /專機加班/.test(x.result)]), [[300, true]]);
    p.island = 'earth'; store.setPlayerTile(a.id, 100);
    assert.equal(store.takeRoute(a.id, 'water', 'pilot', { pay: true }).island, 'water', '同一天可以再加班');
    assert.equal(p.coins, 50);
    p.island = 'earth'; store.setPlayerTile(a.id, 100);
    assert.equal(store.takeRoute(a.id, 'earth', 'home').pos, undefined, '錢不夠還是可以回第 0 格');
    assert.equal(p.pos, 0);
  } finally { dropFive(); }
});

test('土島小遊戲道具（2026-12-20）：萊莫的購物籃選已解鎖的快手補貨／忙碌午餐、每天 1 個、不占小遊戲次數；飛行學員證每天多玩 1 次飛行學院、不消耗', () => {
  const { store, a } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; store.setPlayerTile(a.id, 10); p.bag.lemoBasket = 2;
    assert.deepEqual(G.MYSTERY_POOL.find((x) => x.id === 'lemoBasket'), { id: 'lemoBasket', name: '萊莫的購物籃', icon: '🧺', weight: 50, island: 'earth' });
    assert.throws(() => store.useLemoBasket(a.id, 'market'), /要先在土島解鎖「萊莫的快手補貨」/);
    p.story.flight3 = p.story.list65 = '2026-11-01';
    assert.deepEqual(store.basketGames(a.id), ['market'], '飛行學院不能選；忙碌午餐還沒解鎖');
    assert.throws(() => store.useLemoBasket(a.id, 'resto'), /小莉的忙碌午餐/);
    const mg = store.useLemoBasket(a.id, 'market');
    assert.deepEqual([mg.game, mg.bonus, p.bag.lemoBasket, store.getMinigamesToday(a.id).length], ['market', true, 1, 0], '額外一局，不占每天 1 次');
    const r = store.finishEarthGame(a.id, 'market', { mode: 'challenge', levels: 3 });
    assert.equal(r.stars, 6, '給星照原本規則');
    p.story.resto3 = '2026-11-01';
    assert.throws(() => store.useLemoBasket(a.id, 'resto'), /每天只能用 1 個/);
    // 飛行學員證
    assert.equal(store.flightPassReady(a.id), false, '還沒有學員證');
    p.bag.flightPass = 1;
    assert.equal(store.flightPassReady(a.id), true);
    const fm = store.useFlightPass(a.id);
    assert.deepEqual([fm.game, fm.bonus, p.bag.flightPass, store.getMinigamesToday(a.id).length], ['flight', true, 1, 0], '不消耗、不占次數');
    const fr = store.finishFlightGame(a.id, { mode: 'king', passed: 3, chest: 0 });
    assert.equal(fr.stars, G.flightStars(3, 'king'));
    assert.throws(() => store.useFlightPass(a.id), /明天再來/, '每天 1 次');
    assert.equal(store.flightPassReady(a.id), false);
    p.island = 'fire';
    assert.throws(() => store.useFlightPass(a.id), /要在土島/);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島成就（2026-12-20）：火星奇遇看 story.earthBase（只蓋基地不算）；專注飛行要自己抵達、沒救援、阿翔 0 次、金環全過；小遊戲一般 3 關／3 環、王者 12 以上；舊紀錄不補算', () => {
  const { store, a, storage } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    globalThis.__cgpEarthOpen = true; delete globalThis.__cgpWaterClosed; delete require.cache[require.resolve('../js/game.js')];
    const GE = require('../js/game.js');
    delete globalThis.__cgpEarthOpen; globalThis.__cgpWaterClosed = true; delete require.cache[require.resolve('../js/game.js')];
    const ach = (id) => GE.ACHIEVEMENTS.find((x) => x.id === id);
    const ids = ['marsMeet', 'flightFocus', 'flightEasy', 'flightKing', 'marketEasy', 'marketKing', 'restoEasy', 'restoKing'];
    assert.deepEqual(ids.map((k) => ach(k).cat), ['adventure', 'adventure', 'collect', 'collect', 'collect', 'collect', 'collect', 'collect']);
    assert.ok(!G.ACHIEVEMENTS.find((x) => x.id === 'marsMeet'), '土島沒開放：不加入');
    const p = store.getPlayer(a.id);
    assert.deepEqual(p.earthBest, {}, '預設沒有');
    const chk = () => ids.filter((k) => ach(k).check(store, a.id));
    p.earth.base = true;
    assert.deepEqual(chk(), [], '只蓋好基地不算火星奇遇');
    p.story.earthBase = '2026-11-01';
    assert.deepEqual(chk(), ['marsMeet'], '第 0 格整段演完（舊存檔直接算）');
    // 專注飛行
    const gates = 12;
    [{ won: false, rescued: false, assists: 0, passed: 12, gates }, { won: true, rescued: true, assists: 0, passed: 12, gates }, { won: true, rescued: false, assists: 1, passed: 12, gates },
      { won: true, rescued: false, assists: 0, passed: 11, gates }, null].forEach((r) => assert.equal(store.recordFlightFocus(a.id, r), false));
    assert.equal(store.recordFlightFocus(a.id, { won: true, rescued: false, assists: 0, passed: 12, gates }), true);
    assert.equal(store.recordFlightFocus(a.id, { won: true, rescued: false, assists: 0, passed: 12, gates }), false, '只記第一次');
    // 小遊戲（自己放一局待玩的）
    const play = (game) => { store.data.adventure.minigames.push({ id: 'm' + Math.random(), childId: a.id, date: store.today(), status: 'pending', bonus: true, game, caught: 0, stars: 0, ts: 1 }); };
    play('flight'); store.finishFlightGame(a.id, { mode: 'challenge', passed: 2 });
    play('flight'); store.finishFlightGame(a.id, { mode: 'king', passed: 3 });
    play('market'); store.finishEarthGame(a.id, 'market', { mode: 'challenge', levels: 3 });
    play('market'); store.finishEarthGame(a.id, 'market', { mode: 'king', got: 11 });
    play('resto'); store.finishEarthGame(a.id, 'resto', { mode: 'challenge', levels: 2 });
    play('resto'); store.finishEarthGame(a.id, 'resto', { mode: 'king', got: 12 });
    assert.deepEqual(chk(), ['marsMeet', 'flightFocus', 'flightKing', 'marketEasy', 'restoKing']);
    // 存檔重開保留
    const s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.deepEqual(Object.keys(s2.getPlayer(a.id).earthBest).sort(), ['flightFocus', 'flightKing', 'marketEasy', 'restoKing']);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島新玩法成就 8 個（2026-12-24）：只在 earthOn 加入；美食之旅、叫醒小齒、第一天上工、小老闆開張補算舊存檔；全能小職人 5 種；客滿啦 5 位；米其林 5 樣累計；生意興隆 300 元', () => {
  globalThis.__cgpEarthOpen = true; delete globalThis.__cgpWaterClosed; delete require.cache[require.resolve('../js/game.js')];
  const GE = require('../js/game.js');
  delete globalThis.__cgpEarthOpen; globalThis.__cgpWaterClosed = true; delete require.cache[require.resolve('../js/game.js')];
  const ids = ['foodTrip', 'wakeGear', 'proFirst', 'proAll', 'restoOpen', 'restoFull', 'michelin', 'restoRich'];
  const ach = (id) => GE.ACHIEVEMENTS.find((x) => x.id === id);
  assert.deepEqual(ids.map((k) => ach(k).cat), ['adventure', 'adventure', 'collect', 'collect', 'collect', 'collect', 'collect', 'collect'], '冒險綠框 2 個、收集紫框 6 個');
  assert.ok(!G.ACHIEVEMENTS.find((x) => ids.includes(x.id)), '土島沒開放：不加入');
  assert.deepEqual(G.BIZ.ORDER, ['bbq', 'cake', 'tako', 'tea', 'soup']);
  // 舊存檔：沒有新欄位 → migrate 補預設；jobCount 有打工 → 補算做過的職業
  const ctx = makeStore('2026-12-24T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'A' }), b = store.addChild({ name: 'B' });
  store.getPlayer(a.id); store.getPlayer(b.id); store.save();
  const raw = JSON.parse(ctx.storage.getItem(STORAGE_KEY));
  const pa = raw.adventure.players[a.id], pb = raw.adventure.players[b.id];
  pa.stats = { chests: 3, mystery: 1 };
  pb.stats = { chests: 0, mystery: 0 }; pb.jobCount = { market: 2, fish: 1 };
  pb.earth.wakeBest = { t: 420, refused: 0 }; pb.bizLast = { date: '2026-12-22', profit: 40, income: 45, guests: 4 };
  ['trip1', 'trip2', 'trip3', 'trip4'].forEach((k) => { pb.story[k] = '2026-12-10'; });
  ctx.storage.setItem(STORAGE_KEY, JSON.stringify(raw));
  const s2 = new Store({ storage: ctx.storage, seed: false, now: () => new Date('2026-12-24T10:00:00') });
  const qa = s2.getPlayer(a.id), qb = s2.getPlayer(b.id);
  assert.deepEqual(qa.stats, { chests: 3, mystery: 1, jobKinds: {}, restoSold: {}, restoProfit: 0 }, 'migrate 補預設');
  assert.deepEqual(qb.stats.jobKinds, { market: true, fish: true }, '職業種類從打工次數補算');
  const chk = (s, c) => ids.filter((k) => ach(k).check(s, c));
  assert.deepEqual(chk(s2, a.id), [], '什麼都沒做');
  assert.deepEqual(chk(s2, b.id), ['foodTrip', 'wakeGear', 'proFirst', 'restoOpen'], '舊存檔補算 4 個；客滿、米其林、生意興隆不補算');
  // 美食之旅：少一頁不算；看過正式開幕也算
  delete qa.story.trip1; qa.story.trip2 = qa.story.trip3 = qa.story.trip4 = '2026-12-11';
  assert.deepEqual(chk(s2, a.id), ['wakeGear'], '3 頁不算美食之旅；金島頁走完＝叫醒過小齒');
  qa.story.opening = '2026-12-12';
  assert.ok(ach('foodTrip').check(s2, a.id), '做完第 97 格之後的劇情（正式開幕）也算');
  // 打工發薪：記職業；5 種才算全能小職人
  s2.recordItem(a.id, s2.addItem({ kind: 'bonus', name: '小', points: 50 }).id); s2.settleToday(a.id);
  const pay = (place, day) => { qa.job = { date: s2.today(), place, kind: G.JOB.PLACES[place].kinds[0], paid: false }; s2.payJob(a.id); };
  pay('market'); pay('market');
  assert.deepEqual(qa.stats.jobKinds, { market: true });
  assert.deepEqual(chk(s2, a.id).filter((k) => k.startsWith('pro')), ['proFirst'], '第一天上工');
  pay('fish'); pay('train'); pay('gearmom');
  assert.ok(!ach('proAll').check(s2, a.id), '4 種還不算');
  pay('pilot');
  assert.ok(ach('proAll').check(s2, a.id), '5 種不同的職業');
  // 餐廳結算：記賣出過的料理、profit 累計；5 位都出餐＝客滿
  const settle = (menu, served, income) => {
    const guests = served.map((dish) => ({ dish, served: !!dish, n: 1, price: 10, paid: 10 }));
    qa.biz = { date: s2.today(), menu, guests, at: guests.length, income, done: false };
    return s2.bizSettle(a.id);
  };
  let r = settle({ bbq: { n: 3, cost: 0 }, soup: { n: 2, cost: 0 } }, ['bbq', 'bbq', 'soup', null], 30);
  assert.deepEqual([r.buyers, r.profit], [3, 25]);
  assert.deepEqual([qa.stats.restoSold, qa.stats.restoProfit], [{ bbq: true, soup: true }, 25]);
  assert.deepEqual(chk(s2, a.id).filter((k) => k.startsWith('resto') || k === 'michelin'), ['restoOpen'], '小老闆開張；3 位不算客滿');
  qa.stats.restoProfit = 260;
  r = settle({ cake: { n: 2, cost: 0 }, tako: { n: 2, cost: 0 }, tea: { n: 2, cost: 0 } }, ['cake', 'cake', 'tako', 'tea', 'tea'], 50);
  assert.equal(r.buyers, 5);
  assert.deepEqual(Object.keys(qa.stats.restoSold).sort(), ['bbq', 'cake', 'soup', 'tako', 'tea'], '分兩天累計 5 樣');
  assert.equal(qa.stats.restoProfit, 305);
  assert.deepEqual(chk(s2, a.id).filter((k) => k.startsWith('resto') || k === 'michelin'), ['restoOpen', 'restoFull', 'michelin', 'restoRich']);
  // 拿到就保留：存檔重開，紀錄還在
  const s3 = new Store({ storage: ctx.storage, seed: false, now: () => new Date('2026-12-24T10:00:00') });
  assert.deepEqual(s3.getPlayer(a.id).stats.jobKinds, { market: true, fish: true, train: true, gearmom: true, pilot: true });
  assert.equal(s3.getPlayer(a.id).stats.restoProfit, 305);
});

test('金島專機：全通前只去木島；全通後多「回土島」；原本往下一島的出口還在', () => {
  const { store, a } = fiveStore();
  try {
    const p = store.getPlayer(a.id);
    store.setPlayerTile(a.id, END); p.maxReached = END;
    assert.deepEqual(store.crossRoutes(a.id).map((r) => r.to), ['wood']);
    p.allClear = true;
    assert.deepEqual(store.crossRoutes(a.id).map((r) => [r.to, r.way]), [['wood', 'flight'], ['earth', 'flight']]);
    assert.deepEqual(store.flightReady(a.id), { island: 'wood', name: '木島' }, '舊路線照舊');
    assert.equal(store.takeFlight(a.id, 'earth').island, 'earth');
    assert.deepEqual([p.island, p.pos], ['earth', 0]);
    // 未全通：木島、水島、火島第 100 格擲骰照舊往下一島
    p.allClear = false; p.island = 'fire'; store.setPlayerTile(a.id, 100); p.story.launch = '2026-11-01';
    store.data.adventure.rolls = []; p.bag.d6 = 3; store.random = () => 0.1;
    assert.equal(store.rollDice(a.id, 'd6').travel.island, 'earth', '火島終點擲骰往土島');
  } finally { dropFive(); }
});

test('呼叫專機：學院完成前不能用；完成後只能飛去過的島、到第 0 格、扣道具、每天 1 個', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    p.bag.airplane = 3; p.island = 'wood'; store.setPlayerTile(a.id, 30);
    assert.equal(store.airplaneReady(a.id), false);
    assert.throws(() => store.useAirplane(a.id, 'gold'), /飛行學院/);
    p.story.flight3 = '2026-11-01';
    assert.deepEqual(store.airplaneTargets(a.id), ['gold'], '只去過金島');
    assert.throws(() => store.useAirplane(a.id, 'fire'), /去過的島/);
    p.islands.water = { laps: 0, maxReached: 40 };
    assert.deepEqual(store.airplaneTargets(a.id), ['gold', 'water']);
    const r = store.useAirplane(a.id, 'water');
    assert.deepEqual(r, { from: '木島', island: 'water', name: '水島', way: 'airplane' });
    assert.deepEqual([p.island, p.pos, p.bag.airplane], ['water', 0, 2]);
    assert.equal(p.islands.wood.maxReached >= 30, true, '木島進度保存');
    assert.ok(store.data.adventure.itemLog.some((x) => x.action === 'use' && x.item === 'airplane'), '寫道具紀錄');
    assert.throws(() => store.useAirplane(a.id, 'wood'), /每天只能用 1 個/);
    nextDay(env, '2026-11-07T10:00:00');
    assert.equal(store.useAirplane(a.id, 'wood').island, 'wood', '隔天可以再用');
    p.bag.airplane = 0;
    nextDay(env, '2026-11-08T10:00:00');
    assert.throws(() => store.useAirplane(a.id, 'gold'), /沒有呼叫專機/);
  } finally { dropFive(); }
});

test('五島全通第 2 批：火島第 0 格潛水艇 → 水島、水島第 0 格爬樹洞 → 木島、木島第 100 格樹冠寶箱 → 金島；全通前沒有；原本出口還在', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    const at = (isl, n) => { p.island = isl; store.setPlayerTile(a.id, n); };
    const ways = () => store.crossRoutes(a.id).map((r) => [r.to, r.way]);
    at('fire', 0); assert.deepEqual(ways(), [], '未全通：火島第 0 格沒有潛水艇');
    at('water', 0); assert.deepEqual(ways(), []);
    at('wood', 100); assert.deepEqual(ways(), []);
    assert.equal(store.slideToWater(a.id).island, 'water', '原本木島溜滑梯 → 水島還在');
    p.allClear = true;
    at('fire', 1); assert.deepEqual(ways(), [], '火島只有第 0 格');
    at('fire', 0); assert.deepEqual(ways(), [['water', 'sub']]);
    assert.deepEqual(store.takeRoute(a.id, 'water', 'sub'), { from: '火島', island: 'water', name: '水島', way: 'sub' });
    assert.deepEqual([p.island, p.pos], ['water', 0]);
    assert.deepEqual(ways(), [['wood', 'climb']]);
    assert.equal(store.storyResetOffer(a.id), null, '到了不問重置');
    at('wood', 100); assert.deepEqual(ways(), [['gold', 'canopy']]);
    assert.equal(store.takeRoute(a.id, 'gold', 'canopy').island, 'gold');
    assert.deepEqual([p.island, p.pos], ['gold', 0]);
    at('wood', 100); assert.equal(store.slideToWater(a.id).island, 'water', '全通後溜滑梯 → 水島也還在');
    assert.ok(store.data.adventure.itemLog.some((x) => x.action === 'travel' && /潛水艇/.test(x.result)), '換島紀錄寫是怎麼去的');
  } finally { dropFive(); }
});

test('爬樹洞：爬完才到木島第 0 格；每天第一次給 ⭐3、第 2 次起只當交通；換日再給', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    p.allClear = true; p.island = 'water'; store.setPlayerTile(a.id, 5);
    assert.throws(() => store.finishClimb(a.id), /不能/, '不在水島第 0 格');
    store.setPlayerTile(a.id, 0);
    const s0 = store.getStarBalance(a.id);
    const r = store.finishClimb(a.id);
    assert.deepEqual([r.island, r.way, r.stars, p.island, p.pos], ['wood', 'climb', G.CLIMB_STARS, 'wood', 0]);
    assert.equal(store.getStarBalance(a.id), s0 + 3);
    p.island = 'water'; store.setPlayerTile(a.id, 0);
    assert.equal(store.finishClimb(a.id).stars, 0, '今天第 2 次不給星');
    assert.equal(store.getStarBalance(a.id), s0 + 3);
    nextDay(env, '2026-11-07T10:00:00');
    const s1 = store.getStarBalance(a.id);
    p.island = 'water'; store.setPlayerTile(a.id, 0);
    assert.equal(store.finishClimb(a.id).stars, 3, '隔天再給');
    assert.equal(store.getStarBalance(a.id), s1 + 3);
  } finally { dropFive(); }
});

// ---------- 2026-12-15 逐格重玩（五島全通第 3 批 3a：金島、木島） ----------
test('逐格重玩：經過已完成任務格就停下問；跳過走完剩下步數；今天不再問；換日再問', () => {
  const env = p3Store(), { store, a } = env;
  const p = store.getPlayer(a.id);
  p.story.ore = '2026-11-01'; p.story.rail = '2026-11-01';
  store.setPlayerTile(a.id, 2); p.bag.d6 = 5;
  assert.equal(store.replayAt(a.id, 5), null, '家長 12-18：金島還沒通關過，不問重玩');
  p.goldClears = 1;
  store.random = () => face(6);
  const r = store.rollDice(a.id, 'd6');
  assert.deepEqual(r.path, [3, 4, 5], '停在第 5 格（礦工求助）');
  assert.equal(r.event.type, 'replay');
  assert.deepEqual(store.replayHold(a.id), { group: 'ore', tile: 5, left: 3, name: '礦工求助', long: false, pick: false });
  assert.throws(() => store.rollDice(a.id, 'd6'), /先回答要不要重玩「礦工求助」/, '回答前不能再擲');
  assert.deepEqual(store.crossRoutes(a.id), []);
  store.skipReplay(a.id, 'ore');
  const m = store.resumeMove(a.id);
  assert.deepEqual([m.path, p.pos, m.hold], [[6, 7, 8], 8, null], '跳過：走完剩下 3 格');
  assert.notEqual(m.event.type, 'replay');
  assert.equal(store.data.adventure.rolls.slice(-1)[0].to, 8, '擲骰紀錄的終點跟著更新');
  store.setPlayerTile(a.id, 2);
  assert.deepEqual(store.rollDice(a.id, 'd6').path, [3, 4, 5, 6, 7, 8], '今天問過：不再停');
  assert.equal(store.replayAt(a.id, 5), null);
  nextDay(env, '2026-11-07T10:00:00');
  assert.equal(store.replayAt(a.id, 5).group, 'ore', '隔天再問');
  assert.equal(store.replayAt(a.id, 53), null, '沒完成過的任務不問');
});

test('逐格重玩：重玩演完二選一 ⭐3／🪙6；每任務每天領 1 次；不改任務紀錄、不給第一次的獎勵', () => {
  const env = p3Store(), { store, a } = env;
  const p = store.getPlayer(a.id);
  p.story.rail = '2026-11-01'; p.goldClears = 1;
  store.setPlayerTile(a.id, 28); p.bag.d6 = 5;
  store.random = () => face(4);
  store.rollDice(a.id, 'd6');
  assert.deepEqual([p.pos, store.replayHold(a.id).left], [30, 2]);
  assert.throws(() => store.finishReplay(a.id, 'rail', 'star'), /今天還沒重玩/);
  store.startReplay(a.id, 'rail');
  const s0 = store.getStarBalance(a.id);
  assert.throws(() => store.finishReplay(a.id, 'rail', 'gem'), /星星或島嶼幣/);
  assert.deepEqual(store.finishReplay(a.id, 'rail', 'coin'), { kind: 'coin', amount: G.REPLAY_COINS });
  assert.deepEqual([p.coins, store.getStarBalance(a.id)], [6, s0], '島嶼幣 +6、星星不變');
  assert.equal(store.finishReplay(a.id, 'rail', 'star'), null, '同一天不重複領');
  assert.equal(p.story.rail, '2026-11-01', '任務紀錄不變');
  store.resumeMove(a.id);
  assert.equal(p.pos, 32);
  nextDay(env, '2026-11-07T10:00:00');
  store.startReplay(a.id, 'rail');
  const s1 = store.getStarBalance(a.id);
  assert.deepEqual(store.finishReplay(a.id, 'rail', 'star'), { kind: 'star', amount: G.REPLAY_STARS });
  assert.equal(store.getStarBalance(a.id), s1 + 3);
  assert.throws(() => store.startReplay(a.id, 'meal'), /還沒完成過/);
  assert.equal(G.REPLAY.igniDay1.long, true, '多天任務合成一組');
  assert.deepEqual(G.REPLAY.igniDay1.ids, ['igniDay1', 'igniDay2', 'igniDay3']);
  assert.equal(G.REPLAY.igniDay2, undefined);
});

test('逐格重玩：停在重玩格時剛好走完（剩 0 步）→ 回答後觸發那格事件；存檔重開還在等回答', () => {
  const env = p3Store(), { store, a } = env;
  const p = store.getPlayer(a.id);
  p.story.ore = '2026-11-01'; p.goldClears = 1;
  store.setPlayerTile(a.id, 3); p.bag.d6 = 5;
  store.random = () => face(2);
  store.rollDice(a.id, 'd6');
  assert.equal(store.replayHold(a.id).left, 0);
  const s2 = makeStore('2026-11-06T10:00:00', env.storage);
  assert.deepEqual(s2.store.getPlayer(a.id).replayHold, { group: 'ore', tile: 5, left: 0 }, '存檔保留');
  const m = store.resumeMove(a.id);
  assert.deepEqual([m.path, p.pos, p.replayHold], [[], 5, null]);
  assert.equal(m.event.tile, 5, '觸發第 5 格的事件');
});

test('逐格重玩 3b：水島、火島也會問；火島第 80 格三天是一組（一次演完）；停在第 100 格才問', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    G.storiesOf('water').concat(G.storiesOf('fire')).forEach((k) => { p.story[k] = '2026-11-01'; });
    p.islandClears.water = 1; p.islandClears.fire = 1;
    p.island = 'water'; store.setPlayerTile(a.id, 5); p.bag.d6 = 9; p.water.welcomed = true;
    store.random = () => face(6);
    store.rollDice(a.id, 'd6');
    assert.deepEqual([p.pos, store.replayHold(a.id).group], [8, 'memo'], '水島第 8 格藏寶圖');
    store.skipReplay(a.id, 'memo'); store.resumeMove(a.id);
    assert.equal(p.pos, 11);
    p.island = 'fire'; store.setPlayerTile(a.id, 77); p.fire.intro = true;
    store.rollDice(a.id, 'd6');
    const h = store.replayHold(a.id);
    assert.deepEqual([p.pos, h.group, h.name, h.long], [80, 'igniDay1', '伊格尼和火箭', true], '三天合成一組');
    store.skipReplay(a.id, 'igniDay1'); store.resumeMove(a.id);
    assert.equal(p.pos, 83);
    assert.equal(store.replayAt(a.id, 100).group, 'launch', '第 100 格安全發射：停在那格才問（走到終點就停）');
  } finally { dropFive(); }
});

test('逐格重玩 3c：土島第 0 格出發前先問、跳過再走全部步數；第 78／95 格多天一組（第 59、65 格各一關）、第 97 格選一頁；第 100 格開幕', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    G.storiesOf('earth').forEach((k) => { p.story[k] = '2026-11-01'; });
    p.island = 'earth'; store.setPlayerTile(a.id, 0); p.bag.d6 = 9; p.earth.intro = true;
    assert.equal(store.replayAt(a.id, 0), null, '家長 12-18：土島還沒通關（剛做完前進基地），不問重玩');
    p.islandClears.earth = 1;
    store.random = () => face(3);
    const r = store.rollDice(a.id, 'd6');
    const h = store.replayHold(a.id);
    assert.deepEqual([p.pos, r.event.type, h.group, h.left, h.long], [0, 'replay', 'earthBase', 3, false], '停在第 0 格先問前進基地');
    store.skipReplay(a.id, 'earthBase'); store.resumeMove(a.id);
    assert.equal(p.pos, 3, '跳過：走完 3 步');
    store.setPlayerTile(a.id, 4);
    store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 7, '今天問過第 0 格：不再問');
    const at = (n) => { const x = store.replayAt(a.id, n); return x && [x.group, x.name, x.long]; };
    assert.deepEqual(at(65), ['list65', '萊莫的購物清單', false], '2026-12-19 第 65 格拆開：一格一關');
    assert.deepEqual(at(59), ['market65', '萊莫的超市：陸龜奶奶來買東西', false]);
    assert.deepEqual(at(78), ['cookPrep', '小莉的料理教室', true]);
    assert.deepEqual(at(95), ['resto1', '綠洲餐廳開幕準備', true]);
    assert.deepEqual(at(97), ['trip1', '四島之旅', false], '第 97 格改成選一頁重做（不再一次演完）');
    assert.equal(store.replayAt(a.id, 97).pick, true);
    assert.deepEqual(at(20), ['flight1', G.STORIES.flight1.name, false]);
    assert.deepEqual(at(100), ['opening', G.STORIES.opening.name, false]);
  } finally { dropFive(); }
});

test('第 97 格選一頁重做：特產各 ×3、每種最多 9 份、每頁每天 1 次、不給島嶼幣也不能再選 ⭐／🪙', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    G.storiesOf('earth').forEach((k) => { p.story[k] = '2026-11-01'; });
    p.island = 'earth'; store.setPlayerTile(a.id, 97);
    assert.deepEqual(Object.keys(p.specials), ['spice', 'octo', 'nut', 'teabag', 'pearl']);
    assert.throws(() => store.finishTripRedo(a.id, 1), /今天還沒重玩/);
    store.startReplay(a.id, 'trip1');
    const coins0 = p.coins, stars0 = store.getStarBalance(a.id);
    const r = store.finishTripRedo(a.id, 3);
    assert.deepEqual(r.items.map((x) => [x.id, x.add, x.have, x.full]), [['teabag', 3, 3, false], ['pearl', 3, 3, false]], '金島頁：紅茶包＋黃金珍珠各 3');
    assert.deepEqual([p.coins, store.getStarBalance(a.id)], [coins0, stars0], '不給島嶼幣、不給星星');
    assert.equal(store.tripRedoOpen(a.id, 3), false, '這一頁今天做過了');
    assert.throws(() => store.finishTripRedo(a.id, 3), /今天已經重做過/);
    assert.throws(() => store.finishReplay(a.id, 'trip1', 'coin'), /特產/, '不能再選 ⭐／🪙');
    p.specials.octo = 8;
    const r2 = store.finishTripRedo(a.id, 1);
    assert.deepEqual(r2.items.map((x) => [x.id, x.add, x.have, x.full]), [['octo', 1, 9, true]], '最多 9 份，多的放不下');
    // 舊存檔：沒有 specials／超過 9 份 → 補預設、修到 9
    p.specials = { octo: 99, nut: -2 }; p.tripRedo = null;
    const q = store.getPlayer(a.id);
    assert.deepEqual([q.specials.octo, q.specials.nut, q.specials.spice], [9, 0, 0]);
    assert.deepEqual(q.tripRedo, {});
  } finally { dropFive(); }
});

test('金島第 53 格重玩小齒起床：尋寶書金島頁做過才開放；一般寶箱每天 1 個（和吃飯各算各的）；刷新最早出門紀錄', () => {
  const env = fiveStore(), { store, a } = env;
  try {
    const p = store.getPlayer(a.id);
    p.story.trip4 = '';
    delete p.story.trip4;
    assert.equal(store.wakeOpen(a.id), false);
    assert.throws(() => store.finishWakeReplay(a.id, { t: 50 }), /先在第 97 格/);
    p.story.trip4 = '2026-12-01'; p.earth.wakeBest = { t: 60, refused: 2 };
    const c0 = p.bag.chest, m0 = store.getStarBalance(a.id);
    let r = store.finishWakeReplay(a.id, { t: 55, refused: 1, perfect: true, end: 'severe' });
    assert.deepEqual([r.chest, r.best, p.bag.chest - c0, p.earth.wakeBest.t, store.getStarBalance(a.id) - m0], [true, true, 1, 55, 0], '寶箱 1 個、新紀錄、不給耐心星星');
    r = store.finishWakeReplay(a.id, { t: 70 });
    assert.deepEqual([r.chest, r.best, p.bag.chest - c0], [false, false, 1], '同一天不再給寶箱');
    p.gearHouse.giftDone = '2026-12-01';
    assert.equal(store.finishMealGame(a.id).chest, true, '吃飯的寶箱另外算');
  } finally { dropFive(); }
});

test('金島小遊戲（2026-12-19）：完成第 30 格解鎖礦車轉軌道、小遊戲格平分；一般 ⭐1／2／4／6、王者 ⭐1／3／5／8，3 關全過才有寶箱、只結算一次', () => {
  assert.equal(G.STORIES.rail.gate, true, '第 30 格改成走到就停');
  assert.equal(G.STORIES.rail.name, '礦車轉軌道');
  const pickAt = (done, r) => {
    const { store, a } = p3Store();
    const p = store.getPlayer(a.id), n = store.getBoard(a.id).tiles.findIndex(t => t.type === 'minigame');
    if (done) p.story.rail = '2026-11-01';
    store.setPlayerTile(a.id, n);
    store.random = () => r;
    const ev = store._resolveTile(a.id, 0);
    return [store.getPendingMinigame(a.id).game || 'stars', ev.title];
  };
  assert.deepEqual(pickAt(false, 0.9), ['stars', '🎮 小遊戲：抓住星星'], '還沒完成第 30 格：只有抓住星星');
  assert.deepEqual(pickAt(true, 0.1), ['stars', '🎮 小遊戲：抓住星星']);
  assert.deepEqual(pickAt(true, 0.9), ['rail', '🎮 小遊戲：礦車轉軌道'], '解鎖後一半一半');
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  assert.deepEqual(store.goldGames(a.id), []);
  p.story.rail = '2026-11-01'; assert.deepEqual(store.goldGames(a.id), ['rail']);
  p.story.gemsort = '2026-11-02'; assert.deepEqual(store.goldGames(a.id), ['rail', 'gem'], '完成第 48 格解鎖分類寶石');
  assert.deepEqual([0, 1, 2, 3].map(n => G.goldGameStars(n, 'challenge')), [1, 2, 4, 6]);
  assert.deepEqual([0, 1, 2, 3].map(n => G.goldGameStars(n, 'king')), [1, 3, 5, 8]);
  const mk = (game) => { store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
    store.data.adventure.minigames.push({ id: 'm' + Math.random(), childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game }); };
  const bal0 = store.getStarBalance(a.id), chest0 = p.bag.chest, gift0 = p.bag.giftMysteryChest;
  mk('rail'); let r = store.finishGoldGame(a.id, 'rail', { mode: 'challenge', levels: 3 });
  assert.deepEqual([r.stars, r.chest, r.chestKind, p.bag.chest - chest0], [6, 1, 'chest', 1], '一般挑戰 3 關全過：⭐6＋一般寶箱');
  assert.throws(() => store.finishGoldGame(a.id, 'rail', { levels: 3 }), /沒有可以玩的礦車轉軌道/, '不能重複領');
  mk('gem'); r = store.finishGoldGame(a.id, 'gem', { mode: 'king', levels: 1 });
  assert.deepEqual([r.stars, r.chest], [3, 0], '王者寶石碎光、過 1 關：⭐3、沒有寶箱');
  mk('gem'); r = store.finishGoldGame(a.id, 'gem', { mode: 'king', levels: 3 });
  assert.deepEqual([r.stars, r.chestKind, p.bag.giftMysteryChest - gift0], [8, 'giftMysteryChest', 1], '王者全過：⭐8＋神祕寶箱');
  mk('rail'); r = store.finishGoldGame(a.id, 'rail', { mode: 'challenge', levels: 0 });
  assert.equal(r.stars, 1, '至少 ⭐1');
  assert.equal(store.getStarBalance(a.id) - bal0, 18);
  mk('stars'); assert.throws(() => store.finishGoldGame(a.id, 'rail', { levels: 1 }), /沒有可以玩/);
});

test('金島第 30 格（2026-12-19）：走到就停，完成礦車轉軌道才能往前', () => {
  const { store, a } = p3Store();
  store.setPlayerTile(a.id, 27);
  store.random = () => 5.5 / 6;
  store.getPlayer(a.id).bag.d6 = 2;
  store.rollDice(a.id, 'd6');
  assert.equal(store.getPlayer(a.id).pos, 30, '擲 6 也停在第 30 格');
  assert.equal(store.waterTaskHere(a.id), 'rail');
  store.completeStory(a.id, 'rail');
  assert.equal(store.waterTaskHere(a.id), null);
});

test('存檔（2026-12-19）：今天還沒玩的小遊戲種類重新整理後保留（火山隧道快車、礦車轉軌道、分類寶石）', () => {
  ['tunnel', 'rail', 'gem'].forEach((g) => {
    const { store, a, storage } = p3Store();
    store.data.adventure.minigames.push({ id: 'm1', childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: g });
    store.save();
    const back = migrate(JSON.parse(storage.getItem(STORAGE_KEY)));
    assert.equal(back.adventure.minigames.find((m) => m.id === 'm1').game, g, g);
  });
});

test('金島第 48 格（2026-12-19）：大石叔叔分類寶石走到就停；完成後金島小遊戲加入分類寶石', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.story.ore = p.story.rail = '2026-11-01';
  assert.deepEqual([G.STORIES.gemsort.tile, G.STORIES.gemsort.gate], [48, true]);
  store.setPlayerTile(a.id, 45);
  store.random = () => 5.5 / 6;
  p.bag.d6 = 1;
  store.rollDice(a.id, 'd6');
  assert.equal(p.pos, 48, '擲 6 也停在第 48 格');
  assert.equal(store.waterTaskHere(a.id), 'gemsort');
  assert.deepEqual(store.goldGames(a.id), ['rail']);
  store.completeStory(a.id, 'gemsort');
  assert.equal(store.waterTaskHere(a.id), null);
  assert.deepEqual(store.goldGames(a.id), ['rail', 'gem']);
});

test('土島小遊戲（2026-12-19）：完成飛行學院（訓練三）前是抓住星星，之後只有飛行學院；一般 ⭐1／2／4／6、王者 ⭐1／3／5／8，碰到空中寶箱才有；只結算一次；打不開改抓住星星', () => {
  const { store, a } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth';
    const pick = (r) => {
      store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
      store.setPlayerTile(a.id, 48); store.random = () => r;
      const ev = store._resolveTile(a.id, 0);
      return [store.getPendingMinigame(a.id).game || 'stars', ev.title];
    };
    assert.deepEqual(store.earthGames(a.id), []);
    assert.deepEqual(pick(0.9), ['stars', '🎮 小遊戲：抓住星星'], '還沒完成飛行學院：抓住星星');
    p.story.flight3 = '2026-11-01';
    assert.deepEqual(store.earthGames(a.id), ['flight']);
    assert.deepEqual(pick(0.01), ['flight', '🎮 小遊戲：飛行學院'], '完成後拿掉抓住星星');
    assert.deepEqual(pick(0.99), ['flight', '🎮 小遊戲：飛行學院']);
    const bal0 = store.getStarBalance(a.id), chest0 = p.bag.chest, gift0 = p.bag.giftMysteryChest;
    let r = store.finishFlightGame(a.id, { mode: 'challenge', passed: 3, chest: 1 });
    assert.deepEqual([r.stars, r.chest, r.chestKind, p.bag.chest - chest0], [6, 1, 'chest', 1], '一般挑戰 3 環＋碰到寶箱');
    assert.throws(() => store.finishFlightGame(a.id, { passed: 3 }), /沒有可以玩的飛行學院/, '不能重複領');
    pick(0.5); r = store.finishFlightGame(a.id, { mode: 'king', passed: 2, chest: 0 });
    assert.deepEqual([r.stars, r.chest], [5, 0], '王者 2 環、沒碰到寶箱');
    pick(0.5); r = store.finishFlightGame(a.id, { mode: 'king', passed: 3, chest: 1 });
    assert.deepEqual([r.stars, p.bag.giftMysteryChest - gift0], [8, 1], '王者 3 環＋神祕寶箱');
    assert.equal(store.getStarBalance(a.id) - bal0, 19);
    pick(0.5); assert.equal(store.flightGameFallback(a.id), true);
    assert.equal(store.getPendingMinigame(a.id).game, undefined, '打不開：今天改玩抓住星星');
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島小遊戲・萊莫的快手補貨（2026-12-19）：第 65 格完成後加入輪流；一般 3 關 ⭐6＋一般寶箱；王者 2 分鐘拿對 0～3／4～7／8～11／12 以上 → ⭐1／3／5／8，12 樣以上神祕寶箱', () => {
  const { store, a } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; p.story.flight3 = '2026-11-01';
    assert.deepEqual(store.earthGames(a.id), ['flight']);
    p.story.list65 = '2026-11-02';
    assert.deepEqual(store.earthGames(a.id), ['flight', 'market'], '第 65 格完成：加入快手補貨');
    const pick = (r) => {
      store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
      store.setPlayerTile(a.id, 74); store.random = () => r;
      const ev = store._resolveTile(a.id, 0);
      return [store.getPendingMinigame(a.id).game, ev.title];
    };
    assert.deepEqual(pick(0.2), ['flight', '🎮 小遊戲：飛行學院']);
    assert.deepEqual(pick(0.8), ['market', '🎮 小遊戲：萊莫的快手補貨'], '兩種平分');
    assert.deepEqual([0, 3, 4, 7, 8, 11, 12, 30].map(G.quickKingStars), [1, 1, 3, 3, 5, 5, 8, 8]);
    const bal0 = store.getStarBalance(a.id), chest0 = p.bag.chest, gift0 = p.bag.giftMysteryChest;
    let r = store.finishEarthGame(a.id, 'market', { mode: 'challenge', levels: 3 });
    assert.deepEqual([r.stars, r.chest, p.bag.chest - chest0], [6, 1, 1], '一般 3 關：⭐6＋一般寶箱');
    assert.throws(() => store.finishEarthGame(a.id, 'market', { levels: 3 }), /沒有可以玩的萊莫的快手補貨/, '不能重複領');
    pick(0.8); r = store.finishEarthGame(a.id, 'market', { mode: 'king', got: 9 });
    assert.deepEqual([r.stars, r.chest], [5, 0], '王者 9 樣 ⭐5');
    pick(0.8); r = store.finishEarthGame(a.id, 'market', { mode: 'king', got: 12 });
    assert.deepEqual([r.stars, p.bag.giftMysteryChest - gift0], [8, 1], '王者 12 樣 ⭐8＋神祕寶箱');
    assert.equal(store.getStarBalance(a.id) - bal0, 19);
    pick(0.2); assert.throws(() => store.finishEarthGame(a.id, 'market', { got: 3 }), /沒有可以玩/);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('土島小遊戲・小莉的忙碌午餐（2026-12-19）：第 95 格試營運完成後加入輪流（3 種平分）；一般 3 關 ⭐6＋一般寶箱、王者照送對幾樣；存檔重新整理還是忙碌午餐', () => {
  const { store, a, storage } = p3Store();
  G.registerBoard('fire', G.buildFire()); G.registerBoard('earth', G.buildEarth());
  try {
    const p = store.getPlayer(a.id);
    p.island = 'earth'; p.story.flight3 = '2026-11-01'; p.story.list65 = '2026-11-02';
    assert.deepEqual(store.earthGames(a.id), ['flight', 'market']);
    p.story.resto3 = '2026-11-03';
    assert.deepEqual(store.earthGames(a.id), ['flight', 'market', 'resto'], '試營運完成：加入忙碌午餐');
    const pick = (r) => {
      store.data.adventure.minigames = store.data.adventure.minigames.filter(m => m.childId !== a.id);
      store.setPlayerTile(a.id, 74); store.random = () => r;
      const ev = store._resolveTile(a.id, 0);
      return [store.getPendingMinigame(a.id).game, ev.title];
    };
    assert.deepEqual(pick(0.1)[0], 'flight'); assert.deepEqual(pick(0.5)[0], 'market');
    assert.deepEqual(pick(0.9), ['resto', '🎮 小遊戲：小莉的忙碌午餐'], '3 種平分');
    store.save(); const s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.equal(s2.getPendingMinigame(a.id).game, 'resto', '重新整理還是忙碌午餐');
    const bal0 = store.getStarBalance(a.id), chest0 = p.bag.chest;
    let r = store.finishEarthGame(a.id, 'resto', { mode: 'challenge', levels: 3 });
    assert.deepEqual([r.stars, r.chest, p.bag.chest - chest0, r.name], [6, 1, 1, '小莉的忙碌午餐']);
    pick(0.9); r = store.finishEarthGame(a.id, 'resto', { mode: 'king', got: 5 });
    assert.deepEqual([r.stars, r.chest], [3, 0], '王者送對 5 樣 ⭐3');
    assert.equal(store.getStarBalance(a.id) - bal0, 9);
  } finally { delete G.BOARDS.fire; delete G.BOARDS.earth; }
});

test('木島第 20 格（2026-12-19）：森林小精靈帶路啄木鳥抓蟲，走到就停、⭐3、不算木島小英雄；更新前已走過第 20 格或通關過木島的存檔直接算完成（不補演、不補星星）', () => {
  assert.deepEqual([G.STORIES.woodpecker.island, G.STORIES.woodpecker.tile, G.STORIES.woodpecker.gate], ['wood', 20, true]);
  const { store, a, push, storage } = p3Store();
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-01-016'; p.story.pinecone = '2026-11-01'; store.save();
    store.setPlayerTile(a.id, 16);
    store.buyItem(a.id, 'd6');
    push(face(6));
    store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 20, '擲 6 也停在第 20 格');
    assert.equal(store.waterTaskHere(a.id), 'woodpecker');
    const bal = store.getStarBalance(a.id);
    assert.equal(store.completeStory(a.id, 'woodpecker'), true);
    assert.equal(store.getStarBalance(a.id), bal + 3);
    assert.equal(store.waterTaskHere(a.id), null);
    assert.ok(!store.checkAchievements(a.id).some(x => x.id === 'woodHero'));
    // 舊存檔：拿掉一次性旗標、模擬更新前的進度，重新開啟
    const d = store.data.adventure.players;
    d[a.id].story = {}; d[a.id].maxReached = 35; delete d[a.id].wp20; store.save();
    let s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(s2.getPlayer(a.id).story.woodpecker, '在木島走過第 20 格：算完成');
    assert.equal(s2.getPlayer(a.id).wp20, true);
    // 只做一次：之後新走到第 20 格的不會被自動完成
    const q = s2.getPlayer(a.id); q.story = {}; q.maxReached = 20; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(!s2.getPlayer(a.id).story.woodpecker, '一次性：不會再自動完成');
    // 在其他島、木島通關過
    const r = s2.getPlayer(a.id); r.island = 'gold'; r.maxReached = 3; r.islandClears = { wood: 1 }; delete r.wp20; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(s2.getPlayer(a.id).story.woodpecker, '木島通關過：算完成');
    // 木島還沒走到第 20 格：要玩
    const t = s2.getPlayer(a.id); t.story = {}; t.islandClears = {}; t.islands = { wood: { laps: 0, maxReached: 12 } }; delete t.wp20; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(!s2.getPlayer(a.id).story.woodpecker, '還沒走到第 20 格：之後要玩');
  } finally { delete G.BOARDS.wood; }
});

test('木島小遊戲・啄木鳥幫樹抓蟲（2026-12-19）：完成第 20 格後和落葉找松果平分；一般 3 關 ⭐1／2／4／6＋一般寶箱；王者 1 分鐘抓 0～9／10～19／20～29／30 以上 → ⭐1／3／5／8，30 隻以上神祕寶箱；只結算一次；存檔保留', () => {
  assert.deepEqual([0, 9, 10, 19, 20, 29, 30, 99].map(G.woodKingStars), [1, 1, 3, 3, 5, 5, 8, 8]);
  const { store, a, push, storage } = p3Store();
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-01-004'; store.save();
    assert.deepEqual(store.woodGames(a.id), []);
    store.buyItem(a.id, 'd6'); store.buyItem(a.id, 'd6');
    push(face(3), 0.9);                            // 第 7 格小遊戲；還沒完成第 20 格：一定是落葉找松果
    store.rollDice(a.id, 'd6');
    assert.equal(store.getPendingMinigame(a.id).game, 'leaf');
    store.data.adventure.minigames = [];
    p.story.woodpecker = '2026-11-01';
    assert.deepEqual(store.woodGames(a.id), ['woodpecker']);
    store.setPlayerTile(a.id, 4);
    push(face(3), 0.9);                            // 0.9 → 第 2 種（啄木鳥）
    store.rollDice(a.id, 'd6');
    assert.equal(store.getPendingMinigame(a.id).game, 'woodpecker');
    const s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.equal(s2.getPendingMinigame(a.id).game, 'woodpecker', '重新整理還是啄木鳥');
    const bal = store.getStarBalance(a.id), chests = p.bag.chest;
    assert.throws(() => store.finishWoodGame(a.id, 'leaf', {}), /今天沒有可以玩的/);
    const r = store.finishWoodGame(a.id, 'woodpecker', { mode: 'challenge', levels: 3 });
    assert.deepEqual([r.stars, r.chest, r.chestKind], [6, 1, 'chest']);
    assert.equal(store.getStarBalance(a.id), bal + 6);
    assert.equal(p.bag.chest, chests + 1);
    assert.throws(() => store.finishWoodGame(a.id, 'woodpecker', { mode: 'challenge', levels: 3 }), /今天沒有可以玩的/, '只結算一次');
    // 王者：照抓到幾隻
    const mk = () => { store.data.adventure.minigames = [{ id: 'w' + Math.random(), childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'woodpecker' }]; };
    mk(); assert.deepEqual((({ stars, chest }) => [stars, chest])(store.finishWoodGame(a.id, 'woodpecker', { mode: 'king', got: 12 })), [3, 0]);
    mk(); const myst = p.bag.giftMysteryChest || 0;
    const k = store.finishWoodGame(a.id, 'woodpecker', { mode: 'king', got: 31 });
    assert.deepEqual([k.stars, k.chest, k.chestKind, k.got], [8, 1, 'giftMysteryChest', 31]);
    assert.equal(p.bag.giftMysteryChest, myst + 1);
  } finally { delete G.BOARDS.wood; }
});

test('木島第 50 格（2026-12-19）：森林合唱團走到就停、⭐3、不算木島小英雄；舊存檔已走過第 50 格或通關過木島的直接算完成（一次性）；完成後木島小遊戲三種平分；王者照最長記住幾個音給星', () => {
  assert.deepEqual([G.STORIES.chorus.island, G.STORIES.chorus.tile, G.STORIES.chorus.gate], ['wood', 50, true]);
  assert.deepEqual([0, 3, 4, 5, 6, 7, 8, 12].map((n) => G.woodKingStars(n, 'chorus')), [1, 1, 3, 3, 5, 5, 8, 8]);
  assert.deepEqual([9, 10, 30].map((n) => G.woodKingStars(n)), [1, 3, 8], '啄木鳥照舊');
  const { store, a, push, storage } = p3Store();
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-02-046'; p.story.pinecone = p.story.woodpecker = p.story.flowers = '2026-11-01'; store.save();
    store.setPlayerTile(a.id, 46);
    store.buyItem(a.id, 'd6');
    push(face(6));
    store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 50, '擲 6 也停在第 50 格');
    assert.equal(store.waterTaskHere(a.id), 'chorus');
    assert.deepEqual(store.woodGames(a.id), ['woodpecker']);
    assert.equal(store.completeStory(a.id, 'chorus'), true);
    assert.deepEqual(store.woodGames(a.id), ['woodpecker', 'chorus']);
    // 小遊戲：三種平分（0.99 → 第 3 種合唱團）
    store.data.adventure.minigames = []; store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 4); store.buyItem(a.id, 'd6');
    push(face(3), 0.99);
    store.rollDice(a.id, 'd6');
    assert.equal(store.getPendingMinigame(a.id).game, 'chorus');
    const s1 = new Store({ storage, seed: false, now: () => store.now() });
    assert.equal(s1.getPendingMinigame(a.id).game, 'chorus', '重新整理還是合唱團');
    const k = store.finishWoodGame(a.id, 'chorus', { mode: 'king', got: 8 });
    assert.deepEqual([k.stars, k.chest, k.chestKind], [8, 1, 'giftMysteryChest']);
    // 舊存檔
    const d = store.data.adventure.players;
    d[a.id].story = {}; d[a.id].maxReached = 60; delete d[a.id].ch50; delete d[a.id].wp20; store.save();
    let s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(s2.getPlayer(a.id).story.chorus && s2.getPlayer(a.id).story.woodpecker, '走過第 50 格：兩個都算完成');
    const q = s2.getPlayer(a.id); q.story = {}; q.maxReached = 30; delete q.ch50; delete q.wp20; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(s2.getPlayer(a.id).story.woodpecker && !s2.getPlayer(a.id).story.chorus, '走過第 20 格、還沒到第 50 格：合唱團之後要玩');
    const r = s2.getPlayer(a.id); r.story = {}; r.maxReached = 60; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(!s2.getPlayer(a.id).story.chorus, '一次性：不會再自動完成');
  } finally { delete G.BOARDS.wood; }
});

test('木島第 59 格（2026-12-19）：疊木頭蓋樹屋走到就停、⭐3、不算木島小英雄；舊存檔已走過第 59 格或通關過木島的直接算完成（一次性）；完成後木島小遊戲四種平分；王者照和設計圖的相似度（%）給星', () => {
  assert.deepEqual([G.STORIES.treehouse.island, G.STORIES.treehouse.tile, G.STORIES.treehouse.gate], ['wood', 59, true]);
  assert.deepEqual([0, 49, 50, 74, 75, 89, 90, 100].map((n) => G.woodKingStars(n, 'treehouse')), [1, 1, 3, 3, 5, 5, 8, 8]);
  const { store, a, push, storage } = p3Store();
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; p.tileId = 'wood-03-055'; p.story.pinecone = p.story.woodpecker = p.story.flowers = p.story.chorus = '2026-11-01'; store.save();
    store.setPlayerTile(a.id, 55);
    store.buyItem(a.id, 'd6');
    push(face(6));
    store.rollDice(a.id, 'd6');
    assert.equal(p.pos, 59, '擲 6 也停在第 59 格');
    assert.equal(store.waterTaskHere(a.id), 'treehouse');
    assert.equal(store.completeStory(a.id, 'treehouse'), true);
    assert.equal(store.completeStory(a.id, 'treehouse'), false, '不重複給星');
    assert.deepEqual(store.woodGames(a.id), ['woodpecker', 'chorus', 'treehouse']);
    assert.ok(!(store.getPlayer(a.id).achievements || {}).woodHero, '不算木島小英雄');
    // 小遊戲：四種平分（0.99 → 第 4 種樹屋）
    store.data.adventure.minigames = []; store.data.adventure.rolls = [];
    store.setPlayerTile(a.id, 4); store.buyItem(a.id, 'd6');
    push(face(3), 0.99);
    store.rollDice(a.id, 'd6');
    assert.equal(store.getPendingMinigame(a.id).game, 'treehouse');
    const s1 = new Store({ storage, seed: false, now: () => store.now() });
    assert.equal(s1.getPendingMinigame(a.id).game, 'treehouse', '重新整理還是樹屋');
    const k = store.finishWoodGame(a.id, 'treehouse', { mode: 'king', got: 92 });
    assert.deepEqual([k.stars, k.chest, k.chestKind, k.got], [8, 1, 'giftMysteryChest', 92]);
    // 舊存檔
    const d = store.data.adventure.players;
    d[a.id].story = {}; d[a.id].maxReached = 59; delete d[a.id].th59; store.save();
    let s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(s2.getPlayer(a.id).story.treehouse, '走過第 59 格：算完成（地圖上照樣有新樹屋）');
    const q = s2.getPlayer(a.id); q.story = {}; q.maxReached = 58; delete q.th59; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(!s2.getPlayer(a.id).story.treehouse, '還沒到第 59 格：之後要玩');
    const r = s2.getPlayer(a.id); r.story = {}; r.maxReached = 70; s2.save();
    s2 = new Store({ storage, seed: false, now: () => store.now() });
    assert.ok(!s2.getPlayer(a.id).story.treehouse, '一次性：不會再自動完成');
  } finally { delete G.BOARDS.wood; }
});

test('疊木頭蓋樹屋一般挑戰照完成度給星（2026-12-20 家長）：每關 60% 以下 ⭐1、60～79% ⭐2、80% 以上 ⭐3；3 關都 80% 以上才有一般寶箱；王者不變', () => {
  assert.deepEqual([0, 59, 60, 79, 80, 99, 100].map(G.treehouseTier), [1, 1, 2, 2, 3, 3, 3]);
  assert.equal(G.treehouseStars([100, 85, 80]), 9);
  const { store, a } = p3Store();
  G.registerBoard('wood', fakeWood());
  try {
    const p = store.getPlayer(a.id); p.island = 'wood'; store.save();
    const mk = () => { store.data.adventure.minigames = [{ id: 't' + Math.random(), childId: a.id, date: store.today(), status: 'pending', caught: 0, stars: 0, ts: 1, game: 'treehouse' }]; };
    const pick = (r) => [r.stars, r.chest, r.levels];
    mk(); assert.deepEqual(pick(store.finishWoodGame(a.id, 'treehouse', { mode: 'challenge', levels: 3, scores: [40, 65, 90] })), [6, 0, 3]);
    mk(); const ch = p.bag.chest;
    assert.deepEqual(pick(store.finishWoodGame(a.id, 'treehouse', { mode: 'challenge', levels: 3, scores: [80, 100, 95] })), [9, 1, 3]);
    assert.equal(p.bag.chest, ch + 1);
    mk(); assert.deepEqual(pick(store.finishWoodGame(a.id, 'treehouse', { mode: 'challenge', scores: [500, -3, 'x', 70] })), [5, 0, 3], '分數夾在 0～100、最多 3 關');
    mk(); assert.deepEqual(pick(store.finishWoodGame(a.id, 'treehouse', { mode: 'king', got: 92 })).slice(0, 2), [8, 1], '王者照舊');
  } finally { delete G.BOARDS.wood; }
});

test('我的餐廳 3a（2026-12-20）：餐廳日星星 1 換 2 元、最多 20 元、再結算補到上限；當天不能擲骰、打工；冰箱照份數、生鮮放 3 個開餐廳日；採購', () => {
  const ctx = makeStore('2026-12-20T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'A' });
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 20 }).id);   // 4 星
  const p = store.getPlayer(a.id);
  assert.deepEqual([p.fridge, p.restoDay, p.fridgeWaste], [[], null, null], '舊存檔補預設值');
  globalThis.__cgpRestoClosed = true;
  assert.equal(store.restoDayInfo(a.id).can, false, '自動測試設成還沒開放（__cgpRestoClosed）');
  delete globalThis.__cgpRestoClosed;
  globalThis.__cgpRestoOpen = true;
  try {
    assert.equal(store.restoDayInfo(a.id).can, false, '第 100 格正式開幕後才能選');
    p.earth.opened = true;
    assert.deepEqual([store.restoDayInfo(a.id).coins, store.restoDayInfo(a.id).have], [8, 0]);
    assert.throws(() => store.chooseRestoDay(a.id), /先進入今日冒險/);
    store.settleToday(a.id);
    p.fridge = [{ id: 'milk', n: 2, d: 3 }, { id: 'egg', n: 6, d: 1 }, { id: 'rice', n: 6, d: -1 }];
    const r = store.chooseRestoDay(a.id);
    assert.deepEqual([r.stars, r.coins, r.total, store.getStarBalance(a.id)], [4, 8, 8, 0], '4 星換 8 元');
    assert.deepEqual(r.waste, [{ id: 'milk', n: 2 }], '放超過 3 個開餐廳日的牛奶丟掉');
    assert.deepEqual(store.fridgeView(a.id).map(x => [x.id, x.n, x.left]), [['egg', 6, 2], ['rice', 6, null]], '雞蛋含今天還能用 2 天、米不會壞');
    assert.equal(store.isRestoDay(a.id), true);
    assert.throws(() => store.chooseRestoDay(a.id), /已經是餐廳日/);
    assert.throws(() => store.rollDice(a.id, 'd6'), /餐廳日/);
    assert.equal(store.proState(a.id).why === '五島全通後開放' || /餐廳日/.test(store.proState(a.id).why), true);
    store.allowPinReset();
    store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '大', points: 100 }).id);
    store.resettleToday(a.id);
    assert.deepEqual([p.restoDay.stars, p.restoDay.coins, p.coins], [10, 20, 20], '再結算補換到 20 元為止');
    assert.ok(store.getStarBalance(a.id) > 0, '多的星星照常留著');
    // 採購
    assert.deepEqual(store.buyFood(a.id, {}), { ok: false, why: 'empty' });
    assert.deepEqual(store.buyFood(a.id, { chicken: 1 }), { ok: false, why: 'coins', total: 21 });
    assert.deepEqual(store.buyFood(a.id, { pearl: 10 }), { ok: false, why: 'full', id: 'pearl' }, '特產最多 9 份');
    assert.deepEqual(store.buyFood(a.id, { egg: 1, flour: 0, carrot: 0 }), { ok: true, total: 18, coins: 2 });
    assert.deepEqual(p.fridge.filter(x => x.id === 'egg'), [{ id: 'egg', n: 6, d: 2 }, { id: 'egg', n: 6, d: 1 }], '餐廳日買的生鮮從第 1 天算，跟舊的分開放');
    p.coins = 100;
    assert.equal(store.buyFood(a.id, { pearl: 1, flour: 1 }).total, 21);
    assert.deepEqual([p.specials.pearl, p.fridge.find(x => x.id === 'flour')], [1, { id: 'flour', n: 6, d: -1 }]);
    // 存檔
    const s2 = new Store({ storage: ctx.storage, seed: false, now: () => new Date('2026-12-20T11:00:00') });
    const q = s2.getPlayer(a.id);
    assert.deepEqual([q.restoDay, q.fridge.length, q.coins], [{ date: '2026-12-20', stars: 10, coins: 20 }, 4, 79]);
  } finally { delete globalThis.__cgpRestoOpen; }
});

test('我的餐廳 3a（家長 12-21）：五島特產也會壞，放 6 個開餐廳日；批次和 p.specials 對齊、用的時候先扣放最久的', () => {
  const { store, a } = p3Store();
  const p = store.getPlayer(a.id);
  p.specials.octo = 5; p.specialLots = { octo: [{ n: 2, d: 6 }, { n: 1, d: 3 }] };
  let q = store.getPlayer(a.id);
  assert.deepEqual(q.specialLots.octo, [{ n: 2, d: 6 }, { n: 1, d: 3 }, { n: 2, d: 0 }], '多出來的（尋寶書拿到的）當新的一批');
  q.specials.octo = 4;
  assert.deepEqual(store.getPlayer(a.id).specialLots.octo, [{ n: 1, d: 6 }, { n: 1, d: 3 }, { n: 2, d: 0 }], '少掉的從放最久的扣');
  assert.deepEqual(store.fridgeView(a.id).find(x => x.id === 'octo'), { id: 'octo', name: '章魚', icon: '🐙', n: 4, left: 0, special: true });
  const waste = store._ageFridge(a.id);
  assert.deepEqual([waste, q.specials.octo, q.specialLots.octo], [[{ id: 'octo', n: 1 }], 3, [{ n: 1, d: 4 }, { n: 2, d: 1 }]], '超過 6 個開餐廳日的丟掉');
});

test('我的餐廳 3b（2026-12-21）：開店前一次做好（扣材料、先用快壞的）、客人用日期＋孩子定好不能重抽、照順序收錢、結算扣水電瓦斯 5 元', () => {
  const ctx = makeStore('2026-12-21T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'A' });
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 50 }).id);
  const p = store.getPlayer(a.id);
  globalThis.__cgpRestoOpen = true;
  try {
    p.earth.opened = true;
    store.settleToday(a.id);
    assert.deepEqual(store.bizStart(a.id, { soup: { lv: 1, n: 6 } }), { ok: false, why: 'day' }, '要先選餐廳日');
    store.chooseRestoDay(a.id);
    p.fridge = [{ id: 'carrot', n: 1, d: 2 }, { id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }, { id: 'milk', n: 6, d: 0 }, { id: 'ice', n: 6, d: 0 }];
    p.specials.teabag = 1; p.specials.pearl = 2;
    const info = Object.fromEntries(store.bizMenuInfo(a.id).map(m => [m.id, m]));
    assert.deepEqual([info.soup.can, info.tea.can, info.bbq.can, info.bbq.ready, info.soup.price], [6, 3, 0, true, [15, 20, 25]], '湯一鍋 6 碗；奶茶牛奶 6 份只夠 3 杯；烤肉做菜遊戲開放了（沒材料做 0 份）');
    assert.deepEqual(store.bizStart(a.id, {}), { ok: false, why: 'empty' });
    assert.deepEqual(store.bizStart(a.id, { tea: { lv: 1, n: 4 } }), { ok: false, why: 'stock', dish: 'tea' });
    const r = store.bizStart(a.id, { soup: { lv: 1, n: 6 }, tea: { lv: 0, n: 2 } });
    assert.equal(r.ok, true);
    assert.deepEqual(p.fridge, [{ id: 'carrot', n: 1, d: 0 }, { id: 'milk', n: 2, d: 0 }, { id: 'ice', n: 4, d: 0 }], '先用放比較久的紅蘿蔔；奶茶 2 杯用牛奶 4 份、冰塊 2 份');
    assert.deepEqual([p.specials.teabag, p.specials.pearl], [0, 1]);
    const b = r.biz;
    assert.ok(b.guests.length >= 3 && b.guests.length <= 5, '3～5 位客人');
    assert.ok(b.guests.some(x => x.dish), '至少 1 位會買');
    assert.ok(b.guests.every(x => !x.dish || (x.price === b.menu[x.dish].price && x.paid >= x.price)));
    assert.ok(b.guests.filter(x => x.dish === 'tea').length <= 2, '賣完就沒有');
    assert.deepEqual(store.bizStart(a.id, { soup: { lv: 1, n: 6 } }), { ok: false, why: 'done' }, '一天只營業一次');
    // 同一天、同一個孩子：客人一樣（不能重抽）
    const s2 = new Store({ storage: ctx.storage, seed: false, now: () => new Date('2026-12-21T11:00:00') });
    assert.deepEqual(s2.getPlayer(a.id).biz.guests, b.guests);
    assert.equal(store.bizServe(a.id, 1), false, '照順序');
    let income = 0;
    b.guests.forEach((x, i) => { assert.equal(store.bizServe(a.id, i), true); if (x.dish) income += x.price * (x.n || 1); });
    const coins0 = p.coins;
    const res = store.bizSettle(a.id);
    assert.deepEqual([res.income, res.fee, res.profit, p.coins - coins0], [income, 5, income - 5, income - 5]);
    assert.equal(res.buyers, b.guests.filter(x => x.dish).length);
    assert.equal(store.bizSettle(a.id), res, '不重複結算');
    assert.deepEqual(p.bizLast, { date: '2026-12-21', profit: income - 5, income, guests: b.guests.length });
  } finally { delete globalThis.__cgpRestoOpen; }
});

test('我的餐廳 3b：客人類型照加分（裝飾擺滿、口碑、3 道菜）；節省型只買便宜的、太貴就走；水電瓦斯不夠扣到 0', () => {
  const ctx = makeStore('2026-12-22T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'B' });
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 50 }).id);
  const p = store.getPlayer(a.id);
  globalThis.__cgpRestoOpen = true;
  try {
    p.earth.opened = true; store.settleToday(a.id); store.chooseRestoDay(a.id);
    p.fridge = [{ id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }];
    const b = store.bizStart(a.id, { soup: { lv: 2, n: 1 } }).biz;
    assert.equal(b.bonus, 0);
    assert.ok(b.guests.every(x => x.type !== 'rich'), '加分 0～1 項：沒有大方型');
    b.guests.forEach(x => { if (x.dish) assert.ok(x === b.guests[0] || x.type === 'rich', '貴的只有大方型會買（或保底的第一位）'); });
    assert.equal(b.guests.filter(x => x.dish).length, 1, '只做 1 份');
    assert.ok(b.guests.slice(1).every(x => x.why === 'pricey' || x.why === 'soldout'));
    b.guests.forEach((x, i) => store.bizServe(a.id, i));
    const res = store.bizSettle(a.id);
    assert.deepEqual([res.income, res.fee, res.profit], [25, 5, 20]);
    assert.ok(['pricey', 'soldout'].includes(res.tip));
  } finally { delete globalThis.__cgpRestoOpen; }
});

test('我的餐廳 3c（2026-12-21）：客人小狀況（80%、日期＋孩子決定）第一次就做對 → 口碑 +1；沒賣完的菜跟萊莫換 1 樣便宜材料', () => {
  const ctx = makeStore('2026-12-21T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'C' });
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 50 }).id);
  const p = store.getPlayer(a.id);
  globalThis.__cgpRestoOpen = true;
  try {
    p.earth.opened = true; store.settleToday(a.id); store.chooseRestoDay(a.id);
    p.fridge = [{ id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }];
    const b = store.bizStart(a.id, { soup: { lv: 0, n: 6 } }).biz;
    const s2 = new Store({ storage: ctx.storage, seed: false, now: () => new Date('2026-12-21T11:00:00') });
    assert.deepEqual(s2.getPlayer(a.id).biz.ev, b.ev, '小狀況不能重抽');
    if (b.ev) {
      assert.ok(G.BIZ.EVENTS.includes(b.ev.kind));
      assert.ok(b.guests[b.ev.i].dish, '發生在有買菜的客人');
      assert.equal(store.bizEvent(a.id, true), true);
      assert.equal(store.bizEvent(a.id, false), false, '只記第一次');
    } else b.ev = { kind: 'napkin', i: 0, ok: true };
    b.guests.forEach((x, i) => store.bizServe(a.id, i));
    const fridge0 = JSON.stringify(p.fridge);
    const res = store.bizSettle(a.id);
    assert.deepEqual([res.rep, p.bizRep, res.ev.ok], [1, 1, true], '做對 → 口碑');
    const sold = b.guests.filter(x => x.dish).reduce((t, x) => t + (x.n || 1), 0);
    if (sold < 6) {
      assert.ok(G.BIZ.SWAP.includes(res.swap.id) && G.FOOD[res.swap.id].p <= 9, '換 1 樣 9 元以內的材料');
      assert.ok(p.fridge.some(x => x.id === res.swap.id), '放進冰箱');
      assert.notEqual(JSON.stringify(p.fridge), fridge0);
    } else assert.equal(res.swap, null);
  } finally { delete globalThis.__cgpRestoOpen; }
});

test('我的餐廳 3c：口碑規則（做不好歸 0、沒狀況維持）；新主線任務第一次完成，五島全通後 ⭐3 或 🪙6 二選一', () => {
  const ctx = makeStore('2026-12-21T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'D' });
  store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 50 }).id);
  const p = store.getPlayer(a.id);
  globalThis.__cgpRestoOpen = true;
  try {
    p.earth.opened = true; store.settleToday(a.id); store.chooseRestoDay(a.id);
    p.bizRep = 1;
    p.fridge = [{ id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }];
    const b = store.bizStart(a.id, { soup: { lv: 0, n: 6 } }).biz;
    assert.ok(b.bonus >= 1, '口碑算進客人加分');
    assert.deepEqual([b.rep, b.deco], [true, false], '口碑好 → 客人進門會說「聽說這家店服務不錯」；裝飾沒擺滿不誇漂亮');
    b.ev = { kind: 'spill', i: b.guests.findIndex(x => x.dish) };
    assert.equal(store.bizEvent(a.id, false), true);
    b.guests.forEach((x, i) => store.bizServe(a.id, i));
    assert.equal(store.bizSettle(a.id).rep, 0, '做不好 → 口碑沒有加分');
    p.bizRep = 1; p.biz.done = false; p.biz.ev = null; delete p.biz.result;
    assert.equal(store.bizSettle(a.id).rep, 1, '沒狀況 → 維持');
  } finally { delete globalThis.__cgpRestoOpen; }
  // 任務獎勵
  assert.equal(store.storyCoinPick(a.id, 'rail'), false, '五島全通前只給 ⭐3');
  p.allClear = true;
  assert.equal(store.storyCoinPick(a.id, 'rail'), true);
  const coins0 = p.coins, stars0 = store.getStarBalance(a.id);
  assert.equal(store.completeStory(a.id, 'rail', 'coin'), true);
  assert.deepEqual([p.coins - coins0, store.getStarBalance(a.id) - stars0], [G.REPLAY_COINS, 0], '選島嶼幣 🪙6');
  assert.equal(store.storyCoinPick(a.id, 'rail'), false, '做過了就不再選');
  assert.equal(store.completeStory(a.id, 'gemsort', 'star'), true);
  assert.equal(store.getStarBalance(a.id) - stars0, G.STORY_STARS, '選星星 ⭐3');
});

test('我的餐廳 3c（家長 12-21 加）：小狀況 5 種一樣多；再多點 1 份：有剩 → 這位客人吃 2 份（收 2 份的錢、賣出算 2 份），賣完 → extra false', () => {
  assert.deepEqual(G.BIZ.EVENTS, ['spill', 'napkin', 'forgot', 'toilet', 'more']);
  let seenMore = { yes: 0, no: 0 }, kinds = {};
  for (let k = 0; k < 120; k++) {
    const ctx = makeStore('2026-12-21T10:00:00');
    const store = ctx.store, a = store.addChild({ name: 'M' + k });
    store.recordItem(a.id, store.addItem({ kind: 'bonus', name: '小', points: 50 }).id);
    const p = store.getPlayer(a.id);
    globalThis.__cgpRestoOpen = true;
    try {
      p.earth.opened = true; store.settleToday(a.id); store.chooseRestoDay(a.id);
      p.fridge = [{ id: 'carrot', n: 1, d: 0 }, { id: 'potato', n: 1, d: 0 }, { id: 'tomato', n: 1, d: 0 }];
      const b = store.bizStart(a.id, { soup: { lv: 0, n: k % 2 ? 6 : 1 } }).biz;
      if (!b.ev) continue;
      kinds[b.ev.kind] = (kinds[b.ev.kind] || 0) + 1;
      if (b.ev.kind !== 'more') continue;
      const x = b.guests[b.ev.i], buy = b.guests.filter(y => y.dish).length;
      if (b.ev.extra) {
        seenMore.yes++;
        assert.equal(x.n, 2); assert.ok(x.paid >= x.price * 2, '付的錢夠 2 份');
        assert.ok(buy + 1 <= b.menu.soup.n, '多的那份是有剩的');
        b.guests.forEach((y, i) => store.bizServe(a.id, i));
        const res = store.bizSettle(a.id);
        assert.equal(res.income, b.guests.filter(y => y.dish).reduce((t, y) => t + y.price * (y.n || 1), 0));
        assert.equal(res.sold.soup, buy + 1);
      } else { seenMore.no++; assert.equal(x.n, undefined); assert.equal(buy, b.menu.soup.n, '賣完了才沒有多的'); }
    } finally { delete globalThis.__cgpRestoOpen; }
  }
  assert.equal(Object.keys(kinds).length, 5, '5 種都會抽到：' + JSON.stringify(kinds));
  assert.ok(seenMore.yes > 0 && seenMore.no > 0, JSON.stringify(seenMore));
});

test('載入畫面（2026-12-22）：App 開啟畫面直接寫在 index.html（不靠 JS）；插圖、loading.js 進 SHELL；共用 CGPLoad', () => {
  const html = fsT.readFileSync(pathT.join(__dirname, '../index.html'), 'utf8');
  const sw = fsT.readFileSync(pathT.join(__dirname, '../sw.js'), 'utf8');
  const app = html.match(/<div id="app"[^>]*>([\s\S]*?)<\/div><\/div>/);
  assert.ok(app && /class="boot"/.test(app[1]) && /images\/loading\.webp/.test(app[1]) && /親子集點冒險/.test(app[1]), '#app 裡有開啟畫面');
  assert.equal((app[1].match(/<i><\/i>/g) || []).length, 5, '5 顆星星');
  assert.ok(/prefers-reduced-motion:reduce/.test(app[1]), '減少動態效果時星星靜止');
  assert.ok(!/<script/.test(app[1]), '開啟畫面不靠 JS');
  assert.ok(html.indexOf('js/loading.js') > 0 && html.indexOf('js/loading.js') < html.indexOf('js/app.js'), 'loading.js 在 app.js 前面載入');
  assert.ok(/'images\/loading\.webp'/.test(sw) && /'js\/loading\.js'/.test(sw), '插圖、loading.js 放進 SHELL');
  assert.ok(fsT.statSync(pathT.join(__dirname, '../images/loading.webp')).size < 80 * 1024, '插圖 80 KB 以內');
  const src = fsT.readFileSync(pathT.join(__dirname, '../js/app.js'), 'utf8') + ['earth', 'finale', 'fire', 'water'].map((f) => fsT.readFileSync(pathT.join(__dirname, '../js/' + f + '.js'), 'utf8')).join('\n');
  assert.equal((src.match(/await\s+(Promise\.race\(\[)?A?\.?preloadImages\(/g) || []).length, 0, '被 await 的 preloadImages 都改成載入畫面');
});

test('機器貓點點（2026-12-23）：舊存檔補 flags.ddTips {}、player.ddNight 空；設定頁說明看過記住；晚安提醒每天一次', () => {
  const ctx = makeStore('2026-12-23T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'A' });
  assert.deepEqual(store.data.flags.ddTips, {}, '舊存檔補 {}');
  assert.ok(!store.getPlayer(a.id).ddNight, '還沒跳過晚安提醒');
  store.setDdTip('bonus');
  assert.deepEqual(store.data.flags.ddTips, { bonus: true });
  assert.throws(() => store.setDdTip('../x'), /不明的分頁/);
  assert.equal(store.ddNightSeen(a.id), false);
  store.markDdNight(a.id);
  assert.equal(store.ddNightSeen(a.id), true);
  // 存檔再讀回來：欄位保留、髒資料清掉
  const raw = JSON.parse(ctx.storage.getItem(STORAGE_KEY));
  raw.flags.ddTips.bad = 'x'; raw.flags.ddTips['B!'] = true; raw.adventure.players[a.id].ddNight = 'nope';
  const m = migrate(raw);
  assert.deepEqual(m.flags.ddTips, { bonus: true, bad: true });
  assert.equal(m.adventure.players[a.id].ddNight, '');
  ctx.setDate('2026-12-24T10:00:00');
  assert.equal(store.ddNightSeen(a.id), false, '隔天再跳一次');
});

test('聖誕節特別活動（2026-12-23 家長改版）：活動日期、碰到判定、前方 10～14 格、留在原地跨天、每天最多 1 次、隔天重新出現、12-25 走到身邊、7 種抽 1／神祕寶箱', () => {
  // 活動日期
  assert.equal(G.xmasActive('2026-12-23'), false);
  assert.equal(G.xmasActive('2026-12-24'), true);
  assert.equal(G.xmasActive('2026-12-31'), true);
  assert.equal(G.xmasActive('2027-01-01'), true);
  assert.equal(G.xmasActive('2027-01-02'), false);
  assert.deepEqual(['2026-12-24', '2026-12-25', '2026-12-30', '2026-12-31', '2027-01-01'].map(G.xmasBigDay), [false, true, true, false, false]);
  assert.deepEqual(G.XMAS_GIFTS.map((g) => g.kind + g.qty), ['stars10', 'd61', 'd121', 'skates1', 'magnet1', 'luckyMedal1', 'shield1']);
  assert.equal(G.XMAS_RULES.yesterday('2027-01-01'), '2026-12-31');
  // 碰到判定：停在同格、經過都算；還沒到、後退不算
  assert.equal(G.xmasHit(15, 10, 15, true), true, '停在同格');
  assert.equal(G.xmasHit(15, 10, 18, true), true, '經過');
  assert.equal(G.xmasHit(15, 10, 14, true), false, '還沒到');
  assert.equal(G.xmasHit(15, 16, 12, false), false, '後退不算');
  // 活動期間外：沒有聖誕老公公
  const ctx = makeStore('2026-12-23T10:00:00');
  const store = ctx.store, a = store.addChild({ name: 'A' });
  store.getPlayer(a.id).island = 'gold'; store.setPlayerTile(a.id, 2);
  assert.equal(store.xmasState(a.id), null, '12-23 不出現');
  // 12-24：前方 10～14 格（亂數 0 → 10 格、往回走 1 格、7 種抽第 1 種）
  ctx.setDate('2026-12-24T10:00:00');
  store.random = () => 0;
  let st = store.xmasState(a.id);
  assert.deepEqual([st.pos, st.beside, st.gift, st.count], [12, '', false, 0], '孩子在第 2 格 → 第 12 格');
  store.random = () => 0.99;
  store.getPlayer(a.id).xmas = null; store.setPlayerTile(a.id, 20);
  assert.equal(store.xmasState(a.id).pos, 30, '不超過目前區域的最後一格（金島第一區到第 30 格）');
  store.setPlayerTile(a.id, 30);
  assert.equal(store.xmasState(a.id).beside, 'end', '已經在區域最後一格 → 站在孩子旁邊');
  store.random = () => 0;
  store.getPlayer(a.id).xmas = null; store.setPlayerTile(a.id, 2); store.xmasState(a.id);
  store.getPlayer(a.id).xmas.pos = 15;
  assert.deepEqual(store.xmasAfterMove(a.id, { from: 2, to: 5, far: 5, forward: true }), { hit: false, from: 15, pos: 14, steps: 1 }, '沒碰到：往回走 1 格');
  store.setPlayerTile(a.id, 5);
  assert.deepEqual(store.xmasAfterMove(a.id, { from: 5, to: 3, far: 5, forward: false }), { hit: false, from: 14, pos: 13, steps: 1 }, '後退：不算碰到，他照樣走');
  store.setPlayerTile(a.id, 3);
  // 沒碰到就留在原地，隔天接著走
  ctx.setDate('2026-12-25T10:00:00');
  assert.equal(store.xmasState(a.id).pos, 13, '位置跨天保留');
  // 擦身而過：他走到孩子那格或走過頭 → 碰到（12-25）
  store.getPlayer(a.id).xmas.pos = 5;
  const r = store.xmasAfterMove(a.id, { from: 3, to: 4, far: 4, forward: true });
  assert.equal(r.hit, true, '擦身而過也算碰到');
  store.setPlayerTile(a.id, 4);
  assert.deepEqual([store.getPlayer(a.id).xmas.gift, store.getPlayer(a.id).xmas.metDate], [true, '2026-12-25']);
  assert.equal(store.xmasState(a.id).beside, 'met', '碰到了：站在孩子旁邊等打開禮物');
  assert.equal(store.xmasAfterMove(a.id, { from: 4, to: 8, far: 8, forward: true }), null, '碰到之後不再走');
  assert.deepEqual(store.xmasGive(a.id), { kind: 'giftMysteryChest', qty: 1, big: true }, '12-25～12-30 送神祕寶箱');
  assert.deepEqual([store.getPlayer(a.id).xmas.count, store.getPlayer(a.id).xmas.pos, store.getPlayer(a.id).bag.giftMysteryChest], [1, null, 1]);
  assert.equal(store.xmasState(a.id), null, '今天已經收過：不再出現');
  assert.throws(() => store.xmasGive(a.id), /今天已經收過/);
  // 2026-12-27 家長取消休息日：碰到後隔天就重新出現在前方 10～14 格
  ctx.setDate('2026-12-26T10:00:00');
  assert.equal(store.xmasState(a.id).pos, 14, '12-26 重新出現（孩子第 4 格 → 第 14 格）');
  // 12-24 碰到，12-25 聖誕節照常出現
  const b = store.addChild({ name: 'B' });
  store.getPlayer(b.id).island = 'gold'; store.setPlayerTile(b.id, 1);
  ctx.setDate('2026-12-24T10:00:00');
  store.xmasState(b.id);
  const s0 = store.getStarBalance(b.id);
  assert.deepEqual(store.xmasGive(b.id), { kind: 'stars', qty: 10, big: false }, '12-24 七種抽 1（亂數 0 → 能量星星）');
  assert.equal(store.getStarBalance(b.id), s0 + 10);
  assert.ok(store.data.adventure.ledger.some((l) => l.reason === '聖誕老公公的禮物' && l.delta === 10));
  ctx.setDate('2026-12-25T10:00:00');
  assert.notEqual(store.xmasState(b.id), null, '12-25 不休息');
  // 12-25 保證：骰子用完還沒碰到 → 走到孩子身邊
  const w = store.xmasWalkToKid(b.id);
  assert.deepEqual([w.pos, store.getPlayer(b.id).xmas.gift], [1, true]);
  ctx.setDate('2026-12-31T10:00:00');
  const c = store.addChild({ name: 'C' });
  store.getPlayer(c.id).island = 'gold'; store.setPlayerTile(c.id, 1); store.xmasState(c.id);
  assert.equal(store.xmasWalkToKid(c.id), null, '平常日沒有保證');
  // 7 種平均抽：亂數 0.99 → 防護罩；不受同款持有上限
  store.random = () => 0.99;
  store.getPlayer(c.id).bag.shield = 5;
  assert.deepEqual(store.xmasGive(c.id), { kind: 'shield', qty: 1, big: false });
  assert.equal(store.getPlayer(c.id).bag.shield, 6, '直接放進背包，不受持有上限');
  // 換島、換區域（場景）、跑到他後面：重新放
  ctx.setDate('2027-01-02T10:00:00'); assert.equal(store.xmasState(c.id), null, '1-2 活動結束');
  ctx.setDate('2026-12-28T10:00:00');
  store.random = () => 0;
  const d = store.addChild({ name: 'D' });
  store.getPlayer(d.id).island = 'gold'; store.setPlayerTile(d.id, 5);
  assert.equal(store.xmasState(d.id).pos, 15);
  store.setPlayerTile(d.id, 20);
  assert.equal(store.xmasState(d.id, { hold: true }).pos, 15, '孩子正在移動（還沒判斷碰到）：先不重新放');
  assert.equal(store.xmasState(d.id).pos, 30, '跑到他後面：重新放（不超過區域最後一格）');
  store.setPlayerTile(d.id, 33);
  assert.equal(store.xmasState(d.id).pos, 43, '換區域：重新放');
  // 存檔再讀回來：欄位保留
  const m = migrate(JSON.parse(ctx.storage.getItem(STORAGE_KEY)));
  assert.deepEqual(m.adventure.players[d.id].xmas, { pos: 43, island: 'gold', metDate: '', count: 0, gift: false });
  assert.equal(m.adventure.players[a.id].xmas.count, 1);
  globalThis.__cgpNoXmas = true;
  try { assert.equal(store.xmasOn(), false); } finally { delete globalThis.__cgpNoXmas; }
  // #xmas-test：__cgpXmasDate 假裝今天是活動日
  ctx.setDate('2026-12-20T10:00:00');
  assert.equal(store.xmasOn(), false);
  globalThis.__cgpXmasDate = '2026-12-25';
  try { assert.equal(store.xmasOn(), true); assert.equal(store.xmasDate(), '2026-12-25'); } finally { delete globalThis.__cgpXmasDate; }
});

test('聖誕賀卡（2026-12-24 家長）：第一次開禮物盒一起收到、今年最棒的 3 件事、已經碰過的補寄、每年一張、家長的話、存檔保留', () => {
  const ctx = makeStore('2026-12-24T10:00:00'); const { store } = ctx;
  assert.deepEqual(['2026-12-24', '2026-12-31', '2027-01-01'].map(G.xmasYear), [2026, 2026, 2026], '1-1 收到也算前一年');
  store.random = () => 0;
  const kid = (n) => { const c = store.addChild({ name: n }); store.getPlayer(c.id).island = 'gold'; store.setPlayerTile(c.id, 1); return c.id; };
  const it = (n, p) => store.addItem({ kind: 'bonus', name: n, points: p });
  const bag = it('自己整理書包', 5), big = it('大好事', 135), bowl = it('幫忙擺碗筷', 2);
  const add = (id, i, d) => store.addRecordOn(id, i.id, d);
  // 沒有紀錄：3 句都用鼓勵的話
  const a = kid('A');
  assert.deepEqual(store.xmasBestLines(a, 2026), G.XMAS_CARD.fill);
  // 只有少少幾筆：最常做＋總數＋補 1 句
  add(a, bowl, '2026-12-20'); add(a, bowl, '2026-12-22');
  assert.deepEqual(store.xmasBestLines(a, 2026), ['你最常做的好事是「幫忙擺碗筷」，一共 2 次！', '你今年一共做了 2 件好事！', G.XMAS_CARD.fill[0]]);
  // 去年的不算；連續 5 天才寫；最棒的一天要滿 100 分（照點數尺度）
  const b = kid('B');
  for (let d = 5; d <= 8; d++) add(b, bag, '2026-12-0' + d);
  add(b, big, '2025-12-03');
  assert.equal(store.xmasBestLines(b, 2026)[0], '你最常做的好事是「自己整理書包」，一共 4 次！');
  add(b, bag, '2026-12-09'); add(b, big, '2026-12-03');
  assert.deepEqual(store.xmasBestLines(b, 2026), ['12 月 3 日那天，你一天就得了 135 分！', '你連續 5 天都做到「自己整理書包」！', '你最常做的好事是「自己整理書包」，一共 5 次！']);
  // 每週挑戰排在最常做前面，挑戰的獎勵不算好事次數（挑戰刪掉也一樣）
  store.data.records.push({ id: 'ch', childId: b, type: 'bonus', refId: 'gone', name: '🏆 本週挑戰', points: 20, stars: 0, date: '2026-12-10', ts: 1 });
  assert.equal(store.xmasBestLines(b, 2026)[2], '你完成了 1 次每週挑戰！');
  // 好習慣畢業最優先
  const real = store.getHabitBadges;
  store.getHabitBadges = () => [{ itemName: '自己刷牙', date: '2026-05-01' }, { itemName: '舊的', date: '2025-05-01' }];
  assert.equal(store.xmasBestLines(b, 2026)[0], '你把「自己刷牙」練成高手，好習慣畢業了！');
  store.getHabitBadges = () => ['自己刷牙', '整理書包', '早睡早起'].map((n) => ({ itemName: n, date: '2026-05-01' }));
  assert.equal(store.xmasBestLines(b, 2026)[0], '你有 3 個好習慣畢業了：自己刷牙、整理書包、早睡早起！');
  store.getHabitBadges = real;
  // 還沒碰過：沒有賀卡；第一次開禮物盒一起收到，之後的紀錄不影響
  assert.equal(store.xmasCardDue(b), false); assert.equal(store.xmasOpenCard(b), null);
  store.getPlayer(b).xmas = { pos: 1, island: 'gold', metDate: '2026-12-24', count: 0, gift: true };
  assert.equal(store.xmasCardDue(b), false, '禮物盒還沒打開：等打開一起給');
  store.xmasGive(b);
  const card = store.xmasOpenCard(b), lines = card.lines.slice();
  assert.deepEqual([card.year, card.date, card.gift, card.seen, lines.length], [2026, '2026-12-24', 'stars', false, 3]);
  assert.equal(store.xmasCardDue(b), true, '沒看就關掉：進地圖再寄');
  store.markXmasCardSeen(b, 2026); assert.equal(store.xmasCardDue(b), false);
  for (let d = 10; d <= 20; d++) add(b, bag, '2026-12-' + d);
  assert.deepEqual(store.xmasCard(b, 2026).lines, lines, '收到後不變');
  ctx.setDate('2026-12-26T10:00:00'); store.getPlayer(b).xmas.gift = true; store.xmasGive(b);
  assert.equal(store.getXmasCards(b).length, 1, '一年只有一張');
  // 賀卡上線前就碰過：補寄；去年碰過的不算；活動期間以外不寄
  store.getPlayer(a).xmas = { pos: null, island: 'gold', metDate: '2025-12-30', count: 2, gift: false };
  assert.equal(store.xmasCardDue(a), false, '去年碰過、今年還沒');
  store.getPlayer(a).xmas.metDate = '2026-12-24';
  assert.equal(store.xmasCardDue(a), true);
  ctx.setDate('2027-01-02T10:00:00'); assert.equal(store.xmasCardDue(a), false); assert.equal(store.xmasOpenCard(a), null);
  ctx.setDate('2027-01-01T10:00:00'); assert.equal(store.xmasOpenCard(a).year, 2026);
  // 明年再一張，照年份排
  ctx.setDate('2027-12-24T10:00:00');
  store.getPlayer(b).xmas = { pos: 1, island: 'gold', metDate: '2027-12-24', count: 1, gift: true }; store.xmasGive(b);
  assert.deepEqual(store.getXmasCards(b).map((c) => c.year), [2026, 2027]);
  // 家長的話：要家長密碼、最多 150 字、空白用預設；刪孩子一起刪
  assert.throws(() => store.setXmasCardMsg(b, 'x'), /家長密碼/);
  store._parentUnlocked = true;
  store.setXmasCardMsg(b, '  ' + '好'.repeat(200)); assert.equal(store.getXmasCardMsg(b).length, 150);
  store.setXmasCardMsg(a, '爸爸愛你'); store.setXmasCardMsg(a, ' '); assert.equal(store.getXmasCardMsg(a), '');
  const m = migrate(JSON.parse(ctx.storage.getItem(STORAGE_KEY)));
  assert.deepEqual(m.adventure.players[b].xmasCards, store.getPlayer(b).xmasCards);
  assert.equal(m.settings.xmasCardMsg[b].length, 150);
  store.deleteChild(b); assert.equal(store.data.settings.xmasCardMsg[b], undefined);
  // 舊存檔、壞資料
  const old = JSON.parse(ctx.storage.getItem(STORAGE_KEY)); delete old.settings.xmasCardMsg; old.adventure.players[a].xmasCards = [{ year: 'x' }, null];
  const m2 = migrate(old);
  assert.deepEqual([m2.settings.xmasCardMsg, m2.adventure.players[a].xmasCards], [{}, []]);
});

test('聖誕活動（2026-12-24 修正）：碰到後沒開禮物盒、隔幾天才開，同一天不會再出現第二次', () => {
  const ctx = makeStore('2026-12-28T10:00:00'); const { store } = ctx;
  const id = store.addChild({ name: 'A' }).id; store.getPlayer(id).island = 'gold'; store.setPlayerTile(id, 5);
  const open = (day, met) => { ctx.setDate(day + 'T10:00:00'); store.getPlayer(id).xmas = { pos: 5, island: 'gold', metDate: met, count: 0, gift: true }; store.xmasGive(id); return [store.xmasState(id), store.getPlayer(id).xmas.metDate]; };
  assert.deepEqual(open('2026-12-28', '2026-12-26'), [null, '2026-12-28']);
  assert.deepEqual(open('2026-12-25', '2026-12-24'), [null, '2026-12-25'], '12-24 碰到、12-25 才開：當天也只有 1 次');
  assert.deepEqual(open('2026-12-27', '2026-12-26'), [null, '2026-12-27'], '隔天開：改算當天，一天只有 1 次，12-28 再出現');
  assert.deepEqual(open('2027-12-24', '2027-01-01'), [null, '2027-12-24'], '去年沒開的');
});
