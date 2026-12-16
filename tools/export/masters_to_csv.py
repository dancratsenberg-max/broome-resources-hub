"""Write the repo masters (masters/<county>.json) out as the Drive record CSVs.

Keeps the 20 columns the Drive record has always had, in the same order, then adds
the status columns the masters now carry. Pulled rows stay in, marked, so the record
keeps its history.  Usage: python3 tools/export/masters_to_csv.py OUTDIR
"""
import csv, json, sys, os, ast

BASE = ['id','name','lane','sub','shelves','town','address','phone','hours','website','email',
        'what','who','apply','cost','source','date_checked','placed_by','county','category']
EXTRA = ['status','overview','services','website_status','website_dead','website_was',
         'review_flag','hide_street','checked_url','official_sources','moved_from']
NAMES = {'broome':'Broome','tioga':'Tioga','jefferson':'Jefferson'}

def shelves(v):
    if isinstance(v, str):
        try: v = ast.literal_eval(v)
        except Exception: return v
    return ' | '.join(v) if isinstance(v, (list, tuple)) else (v or '')

def flat(v):
    if v is None: return ''
    if isinstance(v, (list, tuple)): return ' | '.join(str(x) for x in v)
    if isinstance(v, bool): return 'yes' if v else ''
    return str(v)

def row(r):
    out = {k: flat(r.get(k)) for k in BASE}
    out['shelves'] = shelves(r.get('shelves'))
    p = r.get('pulled')
    out['status'] = ('pulled: ' + (p if isinstance(p, str) else 'yes')) if p else 'live'
    for k in ('overview','services','website_status','website_dead','website_was','review_flag',
              'hide_street','checked_url','moved_from'):
        out[k] = flat(r.get(k))
    facts = ((r.get('official') or {}).get('facts') or []) if isinstance(r.get('official'), dict) else []
    out['official_sources'] = ' | '.join(sorted({f.get('url','') for f in facts if isinstance(f, dict) and f.get('url')}))
    return out

if __name__ == '__main__':
    od = sys.argv[1]; os.makedirs(od, exist_ok=True)
    for c, n in NAMES.items():
        M = json.load(open(f'masters/{c}.json', encoding='utf-8'))
        p = os.path.join(od, f'{c}.csv')
        with open(p, 'w', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=BASE + EXTRA, lineterminator='\r\n')
            w.writeheader()
            for r in M: w.writerow(row(r))
        print(c, len(M), 'rows', sum(1 for r in M if r.get('pulled')), 'pulled', os.path.getsize(p), 'bytes')
