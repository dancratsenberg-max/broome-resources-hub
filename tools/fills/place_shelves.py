#!/usr/bin/env python3
"""Cross-place existing master records onto more shelves, by explicit id list only.

  python3 tools/fills/place_shelves.py <county> <placements.json>
  then: python3 tools/hub_build.py build <county>

placements.json = {"note": "...", "add": [<new record>, ...], "place": {"<shelf>": ["<id>", ...]}}
"add" (optional) appends researched records whose id is not in the master yet; each needs
id, name, lane, sub, shelves, source and checked_url. An id already present is left as is.
Only adds a shelf to `shelves` (never removes, never edits any other field except
appending the note to placed_by). Each id must exist, not be pulled, and the shelf
page must exist in sites/<county>/sub/. Re-running changes nothing.
"""
import json, os, sys

def main(c, pf):
    P = json.load(open(pf, encoding='utf-8'))
    mp = f'masters/{c}.json'
    M = json.load(open(mp, encoding='utf-8'))
    by = {r['id']: r for r in M}
    added = 0
    for x in P.get('add', []):
        for k in ('id', 'name', 'lane', 'sub', 'shelves', 'source', 'checked_url'):
            if not x.get(k): sys.exit(f'new record {x.get("id")} lacks {k}')
        for sh in x['shelves']:
            if not os.path.exists(f'sites/{c}/sub/{sh}.html'): sys.exit(f'no shelf page: {sh}')
        if x['id'] in by: continue
        M.append(x); by[x['id']] = x; added += 1
    for shelf, ids in P['place'].items():
        if not os.path.exists(f'sites/{c}/sub/{shelf}.html'):
            sys.exit(f'no shelf page: {shelf}')
        for i in ids:
            r = by.get(i)
            if r is None or r.get('pulled'):
                sys.exit(f'missing or pulled: {i}')
            sh = r.setdefault('shelves', [])
            if shelf in sh:
                continue
            sh.append(shelf)
            pb = (r.get('placed_by') or '').strip()
            r['placed_by'] = (pb + '; ' if pb else '') + P['note']
            added += 1
    if added:
        open(mp, 'w', encoding='utf-8').write(json.dumps(M, ensure_ascii=False, indent=0))
    print(json.dumps({'county': c, 'added': added}))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
