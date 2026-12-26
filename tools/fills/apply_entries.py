#!/usr/bin/env python3
"""Apply a crew return to a county master (Sarge, Dec 17). Entries file: JSON list of
{"id": ..., "set": {field: value}, "pull": "reason"} or {"add": {record}}. Old values are kept as <field>_was;
every change gets an entry_note with the return's name and date. Removed listings are PULLED, never deleted.
Keeps the master's original formatting. Run: python3 tools/fills/apply_entries.py <county> <entries.json> "<return name>" """
import json, sys, subprocess, os
c, ef, label = sys.argv[1:4]
p = f'masters/{c}.json'
M = json.load(open(p)); by = {r['id']: r for r in M}
E = json.load(open(ef)); done = []; skipped = []
for e in E:
    if 'add' in e:
        r = e['add']
        if r['id'] in by: skipped.append((r['id'], 'id exists')); continue
        r.setdefault('county', c.title()); r['entry_note'] = f'Added from {label}'
        M.append(r); by[r['id']] = r; done.append(('add', r['id'])); continue
    r = by.get(e['id'])
    if not r: skipped.append((e['id'], 'not in master')); continue
    for k, v in (e.get('set') or {}).items():
        if r.get(k) != v:
            if k in r and f'{k}_was' not in r and r.get(k) not in (None, '', []): r[f'{k}_was'] = r[k]
            r[k] = v
    if e.get('pull'): r['pulled'] = e['pull']
    if label not in (r.get('entry_note') or '').split(' | '):  # idempotent: re-running the same batch doesn't double-append (Gus audit Dec 26)
        r['entry_note'] = (r.get('entry_note', '') + ' | ' if r.get('entry_note') else '') + f'{label}'
    done.append(('pull' if e.get('pull') else 'set', e['id']))
orig = subprocess.run(['git', 'show', 'HEAD:' + p], capture_output=True, text=True).stdout
open(p, 'w', encoding='utf-8').write(json.dumps(M, ensure_ascii=False, indent=0) + ('\n' if orig.endswith('\n') else ''))
print(json.dumps({'done': len(done), 'by_kind': {k: sum(1 for d in done if d[0] == k) for k in ('add', 'set', 'pull')}, 'skipped': skipped}))
