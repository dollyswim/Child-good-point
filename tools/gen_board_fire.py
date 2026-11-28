#!/usr/bin/env python3
"""產生 js/board-fire.js：S1、S2 用正式座標（data/fire/fire_scene0N_coordinates.json），
其餘場景先用第 A 節草圖座標（data/fire/fire_island_coordinates_draft_A.json）；正式圖到了換掉檔案重跑即可。"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data', 'fire')
draft = json.load(open(os.path.join(D, 'fire_island_coordinates_draft_A.json')))
tiles = {t['tile']: t for t in draft['tiles']}
spots = {s['npc']: s for s in draft['npcSpots']}
final = []
for n in range(1, 5):
    p = os.path.join(D, 'fire_scene%02d_coordinates.json' % n)
    if os.path.exists(p):
        f = json.load(open(p)); final.append(n)
        for t in f['tiles']: tiles[t['tile']] = t
        for s in f.get('npcSpots', []): spots[s['npc']] = s
out = {'scene': {'width': 1080, 'height': 1350}, 'final': final, 'tiles': [], 'npcSpots': {}, 'hazards': {}}
for n in range(101):
    t = tiles[n]
    out['tiles'].append({'n': n, 'id': t['id'], 'regionId': t['sceneId'], 'gx': round(t['x'], 2), 'gy': round(t['y'], 2)})
    if t.get('hazard'): out['hazards'][str(n)] = t['hazard']
for s in spots.values():   # [中心 x, 腳底 y, 寬, 高]（同水島格式）
    out['npcSpots'][str(s['tile'])] = [s['x'] + s['w'] / 2, s['y'] + s['h'], s['w'], s['h'], s['npc']]
js = ('/*\n * 火島第 0～100 格（Codex 地圖；4 張獨立場景，每張 1080×1350）\n'
      ' * 自動產生自 data/fire/*.json（tools/gen_board_fire.py），請勿手動修改。正式驗收的場景：' + '、'.join('S%d' % n for n in final) + '；其餘先用草圖座標。\n */\n'
      "(function (root) {\n  'use strict';\n  var DATA = " + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ";\n"
      "  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;\n  else root.CGP_FIRE_BOARD = DATA;\n})(typeof self !== 'undefined' ? self : this);\n")
open(os.path.join(ROOT, 'js', 'board-fire.js'), 'w').write(js)
print('ok', len(out['tiles']), 'final', final, 'hazards', out['hazards'])
