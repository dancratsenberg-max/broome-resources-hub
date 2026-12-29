"""Post-run check for the phrase checker (one owner, after all slices finish). Dan, Dec 29, 2026.

  python3 tools/search/merge_check.py                 # merges every results/<today>-*/ slice folder
  python3 tools/search/merge_check.py --date 2026-12-30
  python3 tools/search/merge_check.py --dirs results/a results/b
  python3 tools/search/merge_check.py --set-baseline  # after a clean run: make this merge the "before" for next time

What it does:
 1. Merge + dedupe: reads every all-<slice>.csv, keeps one row per (county, phrase), newest slice wins.
 2. Before/after diff against results/baseline/all.csv (if there is one):
      fixed        was WRONG/EMPTY, now PASS
      regressed    was PASS, now WRONG/EMPTY    <- look at these first
      still-failing, new-failing, new-phrase
 3. Sanity checks:
      trigger targets: every expected guide in the list really exists as a page on that county's site
      fenced lanes: every urgent (crisis/safety) phrase that failed is listed on its own, and the live guide
      pages are scanned for numbers that are banned (Veterans Crisis Line / 988 press 1, 741741, 838255)
      and for 911/988 outside the crisis, mental-health and overdose guides
Output: results/<date>-MERGED/ : all.csv, wiki-needed.csv, search-work.csv, urgent-failures.csv,
        diff.csv, regressions.csv, sanity.txt, summary.txt
"""
import argparse, csv, datetime, glob, json, os, re, shutil
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RES = os.path.join(HERE, 'results')
COUNTIES = json.load(open(os.path.join(HERE, 'counties.json')))
CRISIS_OK = {'crisis', 'ptsd-trauma', 'naloxone-harm-reduction', 'grief-support', 'talk-to-peer', 'mental-health-and-substance',
             'anxiety-panic', 'counseling', 'relapsed', 'loved-one-using', 'alcohol', 'start-mat', 'eating-disorder', 'psychiatric-rights'}
BANNED = [(re.compile(r'Veterans Crisis Line', re.I), 'Veterans Crisis Line'), (re.compile(r'988[^.]{0,40}press(ing)?\s*1', re.I), '988 press 1'),
          (re.compile(r'741\W?741'), '741741'), (re.compile(r'838\W?255'), '838255')]

def read(p): return list(csv.DictReader(open(p, newline=''))) if os.path.exists(p) else []

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--date', default=datetime.date.today().isoformat()); ap.add_argument('--dirs', nargs='*')
    ap.add_argument('--set-baseline', action='store_true')
    a = ap.parse_args()
    dirs = a.dirs or sorted(d for d in glob.glob(os.path.join(RES, a.date + '-*')) if not d.endswith('MERGED') and os.path.isdir(d))
    files = [f for d in dirs for f in sorted(glob.glob(os.path.join(d, 'all-*.csv')))]
    if not files: raise SystemExit('no slice results found in ' + ', '.join(dirs or [RES]))
    merged = {}
    for f in sorted(files, key=os.path.getmtime):           # newest file read last, so it wins
        for r in read(f): merged[(r['county'], r['phrase'].lower())] = r
    rows = sorted(merged.values(), key=lambda r: (r['county'], r['result'], r.get('urgent') != '1', r['kind'], r['phrase']))
    out = os.path.join(RES, a.date + '-MERGED'); os.makedirs(out, exist_ok=True)
    cols = list(rows[0].keys())
    def write(name, rs, c=cols):
        with open(os.path.join(out, name), 'w', newline='') as fh:
            w = csv.DictWriter(fh, fieldnames=c, extrasaction='ignore'); w.writeheader(); w.writerows(rs)
    write('all.csv', rows)
    write('wiki-needed.csv', [r for r in rows if r['result'] == 'EMPTY'])
    write('search-work.csv', [r for r in rows if r['result'] == 'WRONG'])
    write('errors.csv', [r for r in rows if r['result'] == 'ERROR'])
    write('urgent-failures.csv', [r for r in rows if r.get('urgent') == '1' and r['result'] in ('EMPTY', 'WRONG')])

    # before/after
    base = {(r['county'], r['phrase'].lower()): r for r in read(os.path.join(RES, 'baseline', 'all.csv'))}
    diff = []
    for k, r in merged.items():
        b = base.get(k); was = b['result'] if b else ''; now = r['result']
        if not b: ch = 'new-phrase' if now == 'PASS' else 'new-failing'
        elif was in ('WRONG', 'EMPTY') and now == 'PASS': ch = 'fixed'
        elif was == 'PASS' and now in ('WRONG', 'EMPTY'): ch = 'regressed'
        elif was in ('WRONG', 'EMPTY') and now in ('WRONG', 'EMPTY'): ch = 'still-failing'
        else: continue
        diff.append(dict(change=ch, county=r['county'], phrase=r['phrase'], kind=r['kind'], urgent=r.get('urgent', ''),
                         before=was, after=now, expect_guides=r['expect_guides'], guides_shown=r['guides_shown'], first_result=r['first_result']))
    dc = ['change', 'county', 'phrase', 'kind', 'urgent', 'before', 'after', 'expect_guides', 'guides_shown', 'first_result']
    diff.sort(key=lambda d: (['regressed', 'fixed', 'new-failing', 'still-failing', 'new-phrase'].index(d['change']), d['county'], d['phrase']))
    write('diff.csv', diff, dc); write('regressions.csv', [d for d in diff if d['change'] == 'regressed'], dc)

    # sanity
    s = [f'Post-run check {datetime.datetime.now():%Y-%m-%d %H:%M}', f'slices merged: {len(files)} files from {len(dirs)} folders; {len(rows)} unique phrases',
         f'baseline: {"results/baseline/all.csv (" + str(len(base)) + " rows)" if base else "none yet (run with --set-baseline after this check)"}']
    s.append('changes vs baseline: ' + ', '.join(f'{k} {v}' for k, v in Counter(d['change'] for d in diff).items()) if base else 'changes vs baseline: n/a')
    s.append('\nTRIGGER TARGETS (expected guides that do not exist as pages):')
    miss = Counter()
    for r in rows:
        gd = os.path.join(ROOT, COUNTIES[r['county']]['site'], 'situations', 'guide')
        for g in filter(None, r['expect_guides'].split('|')):
            if not os.path.exists(os.path.join(gd, g + '.html')): miss[(r['county'], g)] += 1
    s += [f'  {c}: {g} ({n} phrases)' for (c, g), n in sorted(miss.items())] or ['  none']
    s.append('\nFENCED LANES (live guide pages):')
    bad = []
    for c, v in COUNTIES.items():
        gd = os.path.join(ROOT, v['site'], 'situations', 'guide')
        if not v.get('enabled') or not os.path.isdir(gd): continue
        for f in sorted(os.listdir(gd)):
            if not f.endswith('.html'): continue
            t = re.sub(r'<[^>]+>', ' ', open(os.path.join(gd, f), errors='ignore').read())
            for rx, name in BANNED:
                if rx.search(t): bad.append(f'  {c}/{f}: banned {name}')
            slug = f[:-5]
            if slug not in CRISIS_OK and re.search(r'(?<!\d)988(?!\d)', t): bad.append(f'  {c}/{f}: 988 outside the crisis/mental-health/overdose guides')
    s += bad or ['  clean']
    uf = [r for r in rows if r.get('urgent') == '1' and r['result'] in ('EMPTY', 'WRONG')]
    s.append(f'\nURGENT phrases failing (urgent-failures.csv): {len(uf)}')
    s.append('\nTOTALS')
    for c in sorted({r['county'] for r in rows}):
        s.append(f'  {c}: ' + ', '.join(f'{k} {v}' for k, v in sorted(Counter(r["result"] for r in rows if r["county"] == c).items())))
    open(os.path.join(out, 'sanity.txt'), 'w').write('\n'.join(s) + '\n')
    print('\n'.join(s)); print('wrote', out)
    if a.set_baseline:
        os.makedirs(os.path.join(RES, 'baseline'), exist_ok=True)
        shutil.copy(os.path.join(out, 'all.csv'), os.path.join(RES, 'baseline', 'all.csv')); print('baseline set')

if __name__ == '__main__':
    main()
