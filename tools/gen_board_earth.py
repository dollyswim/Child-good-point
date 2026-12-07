#!/usr/bin/env python3
"""產生 js/board-earth.js：S1～S4 都是正式座標（data/earth/earth_scene0N_coordinates.json，2026-12-06 Codex 正式圖）。"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'earth')
tiles, spots = {}, []
for n in range(1, 5):
    f = json.load(open(os.path.join(D, 'earth_scene%02d_coordinates.json' % n)))
    for t in f['tiles']: tiles[t['tile']] = t
    spots += f.get('npcSpots', [])
out = {'scene': {'width': 1080, 'height': 1350}, 'tiles': [], 'npcSpots': {}, 'hazards': {}}
for n in range(101):
    t = tiles[n]
    out['tiles'].append({'n': n, 'id': t['id'], 'regionId': t['sceneId'], 'gx': round(t['x'], 2), 'gy': round(t['y'], 2)})
    if t.get('hazard'): out['hazards'][str(n)] = t['hazard']
for s in spots:   # [中心 x, 腳底 y, 寬, 高, 代號]（同水島、火島格式）；key＝格號
    out['npcSpots'][str(s['tile'])] = [s['x'] + s['w'] / 2, s['y'] + s['h'], s['w'], s['h'], s['npc']]
# 家長手機驗收後的微調（Codex 原座標保留在 data/earth/，這裡覆蓋）：[中心 x, 腳底 y]
FIX = {
    '45': (600.0, 178),   # 2026-12-07 家長：萊莫原本腳踩在路緣外（像要掉下懸崖）→ 拱門左邊的石板路正中間（A 左圈）
}
for k, (x, y) in FIX.items(): out['npcSpots'][k][0], out['npcSpots'][k][1] = x, y
js = ('/*\n * 土島第 0～100 格（Codex 正式地圖 S1～S4；4 張獨立場景，每張 1080×1350）\n'
      ' * 自動產生自 data/earth/*.json（tools/gen_board_earth.py），請勿手動修改。\n */\n'
      "(function (root) {\n  'use strict';\n  var DATA = " + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ";\n"
      "  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;\n  else root.CGP_EARTH_BOARD = DATA;\n})(typeof self !== 'undefined' ? self : this);\n")
open(os.path.join(ROOT, 'js', 'board-earth.js'), 'w').write(js)
print('ok', len(out['tiles']), 'hazards', out['hazards'], 'spots', list(out['npcSpots']))
