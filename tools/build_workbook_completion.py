"""Generate readonly reference additions; never save or modify the source XLSX."""
import argparse
import colorsys
from collections import Counter
from datetime import date, timedelta
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as E
import zipfile

from build_reference_expansion import read_workbook

ROOT = Path(__file__).resolve().parents[1]
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def read_forging_colors(path):
    """Read the summary sheet's font colors, including per-name rich text runs.

    The detailed sheet supplies counts but mostly uses black text; the summary
    explicitly distinguishes material quality even when equipment names repeat.
    """
    with zipfile.ZipFile(path) as z:
        styles = E.fromstring(z.read('xl/styles.xml'))
        fonts, xfs = styles.find('m:fonts', NS), styles.find('m:cellXfs', NS)
        drawing = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
        scheme = E.fromstring(z.read('xl/theme/theme1.xml')).find('.//' + drawing + 'clrScheme')
        themes = [next(iter(c)).attrib.get('lastClr', next(iter(c)).attrib.get('val')) for c in scheme]

        def color(node):
            if node is None:
                return None
            rgb = node.attrib.get('rgb')
            if rgb:
                return '#' + rgb[-6:].lower()
            if 'theme' not in node.attrib:
                return None
            rgb = themes[int(node.attrib['theme'])]
            channels = [int(rgb[i:i+2], 16) / 255 for i in [0, 2, 4]]
            h, light, saturation = colorsys.rgb_to_hls(*channels)
            tint = float(node.attrib.get('tint', 0))
            light = light * (1 + tint) if tint < 0 else light * (1 - tint) + tint
            return '#' + ''.join(f'{round(c*255):02x}' for c in colorsys.hls_to_rgb(h, light, saturation))

        strings = E.fromstring(z.read('xl/sharedStrings.xml'))
        targets = {r.attrib['Id']: r.attrib['Target'] for r in E.fromstring(z.read('xl/_rels/workbook.xml.rels'))}
        sheet = next(s for s in E.fromstring(z.read('xl/workbook.xml')).find('m:sheets', NS) if s.attrib['name'].strip() == '紫装锻造')
        target = targets[sheet.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']]
        cells, result = E.fromstring(z.read(target.lstrip('/') if target.startswith('/') else 'xl/' + target)), {}
        for cell in cells.findall('m:sheetData/m:row/m:c', NS):
            value = cell.find('m:v', NS)
            if value is None or cell.attrib.get('t') != 's':
                continue
            font = fonts[int(xfs[int(cell.attrib.get('s', '0'))].attrib['fontId'])]
            fallback = color(font.find('m:color', NS))
            string = strings[int(value.text)]
            runs = string.findall('m:r', NS)
            segments = [(r.findtext('m:t', '', NS), color(r.find('m:rPr/m:color', NS)) or fallback) for r in runs] if runs else [(string.findtext('m:t', '', NS), fallback)]
            # Split by the actual delimiter after retaining each character's font.
            text = ''.join(t for t, _ in segments)
            colors = [c for t, c in segments for _ in t]
            offset, names = 0, {}
            for name in text.split('、'):
                first = next((i for i, ch in enumerate(name) if not ch.isspace()), 0)
                names[name.strip().replace('嗜血双刃', '嗜血双匕')] = colors[offset + first] if name else fallback
                offset += len(name) + 1
            result[cell.attrib['r']] = names
        return result


def number(value):
    return float(value) if '.' in str(value) else int(value)


def albums(cells):
    result = []
    for row in [2, 11, 20, 29, 38, 47]:
        for block in ['BCDEF', 'GHIJK', 'LMNOP']:
            first, *cols = block
            card_cols = [col for col in cols if cells.get(f'{col}{row+1}')]
            tier_cols = cols[:3]
            name = cells[f'{first}{row}']
            result.append({
                'id': f'album-{len(result)+1}', 'name': name,
                'type': ['基础', '进阶', '高级'][[2, 11, 20].index(row)] if row < 29 else '命名卡册',
                'cards': [{'name': cells[f'{col}{row+1}'], 'descriptor': cells.get(f'{col}{row+2}', ''), 'count': 1,
                           'source': f'卡册!{col}{row+1}'} for col in card_cols],
                'tiers': [{'level': number(cells[f'{first}{r}']), 'attribute': cells[f'{tier_cols[0]}{r}'],
                           'value': number(cells[f'{tier_cols[1]}{r}']), 'ratio': number(cells[f'{tier_cols[2]}{r}']),
                           'source': f'卡册!{first}{r}:{tier_cols[-1]}{r}'} for r in range(row+4, row+8)],
                'source': f'卡册!{first}{row}:{cols[-1]}{row+7}'})
    source_totals = [{'descriptor': cells[f'R{r}'], 'name': cells[f'S{r}'], 'count': number(cells[f'T{r}']),
                      'source': f'卡册!R{r}:T{r}'} for r in range(5, 39) if f'S{r}' in cells]
    return result, source_totals


def token(raw, source):
    text = re.sub(r'\s+', '', raw).replace('＊', '*').replace('嗜血双刃', '嗜血双匕')
    match = re.fullmatch(r'(.+?)\*(\d+)?', text)
    return {'name': match[1] if match else text, 'count': int(match[2]) if match and match[2] else None,
            'source': [source]}


def stones(raw, source):
    return [{'name': n, 'count': int(q), 'source': [source]} for q, n in re.findall(r'(\d+)(蓝石|紫石|橙石)', raw)]


def purple(sheets, colors=None):
    colors = colors or {}
    short, detail = sheets['紫装锻造'], sheets['紫色装备锻造']
    stage_names = [f'紫色{i}→{i+1}锻' for i in range(5)]+['紫色5锻→升橙'] + [f'橙色{i}→{i+1}锻' for i in range(10)]+['橙色10锻→红金']
    source_rows, category = [], ''
    for r in range(10, 58):
        name = short.get(f'B{r}')
        if name in ['武器', '盔甲', '首饰', '典籍']:
            category = name
        elif name:
            source_rows.append((name, category, r))
    starts = [(r, detail[f'A{r}']) for r in range(2, 154) if f'A{r}' in detail]
    by_name = {name: (r, starts[i+1][0] if i+1 < len(starts) else 153) for i, (r, name) in enumerate(starts)}
    items = []
    for name, category, r in source_rows:
        start, end = by_name[name]
        stone_row = {'武器': 3, '盔甲': 4, '首饰': 5, '典籍': 6}[category]
        stages = []
        for i, label in enumerate(stage_names):
            materials = []
            col = chr(ord('B')+i) if i < 6 else chr(ord('I')+i-6)
            if i < 12:
                for rr in range(start, end):
                    raw = detail.get(f'{col}{rr}', '')
                    if raw and raw.strip() != '-':
                        materials.append(token(raw, f'紫色装备锻造!{col}{rr}'))
            short_col = chr(ord('C')+i) if i < 6 else chr(ord('J')+i-6)
            reference = short.get(f'{short_col}{r}', '')
            if i < 12:
                # Summary explicitly lists each named equipment once. It also
                # supplies stone counts for the matching category/stage.
                candidates = [{'name': n.replace('嗜血双刃', '嗜血双匕'), 'count': 1,
                               'color': colors.get(f'{short_col}{r}', {}).get(n.replace('嗜血双刃', '嗜血双匕')),
                               'colorSource': f'紫装锻造!{short_col}{r}',
                               'source': [f'紫装锻造!{short_col}{r}']} for n in reference.split('、') if n and n != '-']
                candidates += stones(short.get(f'{short_col}{stone_row}', ''), f'紫装锻造!{short_col}{stone_row}')
                for entry in candidates:
                    existing = next((m for m in materials if m['name'] == entry['name']), None)
                    if existing:
                        existing['source'] += entry['source']
                        if entry.get('color'):
                            existing.update({k: entry[k] for k in ['color', 'colorSource']})
                        if existing['count'] is None:
                            existing['count'] = entry['count']
                        elif existing['count'] != entry['count']:
                            existing['conflict'] = entry['count']
                    else:
                        materials.append(entry)
            stages.append({'label': label, 'equipmentColor': colors.get(f'{"B" if i < 6 else "I"}{r}', {}).get(name),
                           'known': i < 12 and bool(materials) and all(m['count'] is not None and 'conflict' not in m for m in materials), 'materials': materials})
        items.append({'name': name, 'category': category, 'initialQuality': '紫', 'color': colors.get(f'B{r}', {}).get(name), 'source': f'紫装锻造!B{r}', 'stages': stages})
    stone_costs = []
    for category, row in [('武器', 3), ('盔甲', 4), ('首饰', 5), ('典籍', 6)]:
        stages = []
        for i in range(12):
            col = chr(ord('C') + i) if i < 6 else chr(ord('J') + i - 6)
            stages.append({'label': stage_names[i] if i != 11 else '橙色5锻→橙金',
                           'materials': stones(short.get(f'{col}{row}', ''), f'紫装锻造!{col}{row}')})
        stone_costs.append({'category': category, 'stages': stages})
    return {'stageNames': stage_names, 'items': items, 'stoneCosts': stone_costs}


def build(sheets, colors=None):
    card_albums, consumption = albums(sheets['卡册'])
    s = sheets['逐鹿']
    shop = [{'progress': number(s[f'A{r}']), 'name': s[f'B{r}'], 'frequency': s.get(f'C{r}', ''),
             'limit': number(s[f'D{r}']), 'price': number(s[f'E{r}']) if s.get(f'E{r}') else None,
             'total': number(s[f'F{r}']) if s.get(f'F{r}') else None,
             'yuanbao': number(s[f'G{r}']) if s.get(f'G{r}') else None, 'source': f'逐鹿!A{r}:G{r}'}
            for r in range(5, 23) if s.get(f'B{r}')]
    purchases = [{'times': int(s[f'A{r}']), 'price': int(s[f'B{r}']), 'total': int(s[f'C{r}']),
                  'source': f'逐鹿!A{r}:C{r}'} for r in range(27, 37)]
    s = sheets['神将速度']
    encounters = [{'id': s[f'{code}{r}'], 'name': s[f'{col}{r}'], 'source': f'神将速度!{code}{r}:{col}{r}'}
                  for code, col in [('B', 'C'), ('D', 'E'), ('F', 'G')] for r in range(107, 126)]
    s, records = sheets['六堂'], []
    for col, hall, other in [('Q', 'R', 'T'), ('V', 'W', 'Y'), ('AA', 'AB', 'AD'), ('AF', 'AG', 'AI')]:
        for r in range(3, 15):
            month, day = map(int, s[f'{col}{r}'].split('-')[0].split('.'))
            records.append({'start': date(2026, month, day).isoformat(), 'hall': s[f'{hall}{r}'], 'other': s.get(f'{other}{r}', ''), 'source': f'六堂!{col}{r}:{other}{r}'})
    for r, start in [(17, '2026-12-21'), (18, '2026-12-28'), (19, '2027-01-04')]:
        records.append({'start': start, 'hall': s[f'R{r}'], 'other': s.get(f'T{r}', ''), 'source': f'六堂!Q{r}:T{r}'})
    pilots = json.loads(subprocess.check_output(['node', '-e', "console.log(JSON.stringify(require('./data/pilots.js').disciples))"], cwd=ROOT, encoding='utf-8'))
    def normalized(text):
        return re.sub(r'[\s·，,。；;：:（）()【】、]', '', text).replace('神水寒渐离', '神水寒高渐离')
    pilot_map = {normalized(p['name']): p for p in pilots}
    s, audit = sheets['神将25阶'], []
    for r in range(4, 110):
        if not s.get(f'H{r}'):
            continue
        name = s[f'D{r}']
        current = pilot_map.get(normalized(name), {'effects': []})
        differences, missing = [], []
        for col, rank in [('F', 15), ('G', 20), ('H', 25)]:
            texts = [e['text'] for e in current['effects'] if e['kind'] == 'breakthrough' and e['rank'] == rank]
            if not texts: missing.append(rank)
            elif not any(normalized(t) == normalized(s[f'{col}{r}']) for t in texts):
                differences.append({'rank': rank, 'original': s[f'{col}{r}'], 'current': texts, 'source': f'神将25阶!{col}{r}'})
        audit.append({'name': name, 'missing': missing, 'differences': differences, 'source': f'神将25阶!D{r}:H{r}'})
    return {'albums': card_albums, 'albumConsumption': consumption, 'purpleForging': purple(sheets, colors), 'shop': shop,
            'albumGains': [{'attribute': sheets['卡册'][f'C{r}'], 'value': number(sheets['卡册'][f'D{r}']), 'ratio': number(sheets['卡册'][f'E{r}']), 'source': f'卡册!C{r}:E{r}'} for r in range(57,61)],
            'purchases': purchases, 'encounters': encounters, 'scheduleRecords': records, 'breakthroughAudit': audit,
            'sourceFile': '测试/秦时相关（更新贯侯钟离昧）20260618.xlsx'}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', default=str(ROOT/'测试'/'秦时相关（更新贯侯钟离昧）20260618.xlsx'))
    parser.add_argument('--output', default=str(ROOT/'data'/'workbook-completion.js'))
    args = parser.parse_args()
    payload = build(read_workbook(args.source), read_forging_colors(args.source))
    Path(args.output).write_text('/* Generated readonly workbook reference additions. */\n(function(root,factory){var data=factory();if(typeof module===\'object\'&&module.exports)module.exports=data;if(root)root.WORKBOOK_COMPLETION_DATA=data;})(typeof globalThis!==\'undefined\'?globalThis:this,function(){return '+json.dumps(payload, ensure_ascii=False, indent=2)+';});\n', encoding='utf-8')
    print(json.dumps({k: len(v) for k,v in payload.items() if isinstance(v,list)}, ensure_ascii=False))
