#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): town clean-up in the masters (ideas V-11 + Dan's Everyday Essentials notes).
1. Spelling: "BINGHAMTON", "City Of Binghamton", "Village Of Endicott", "Town Of Vestal" -> one spelling per place,
   so the town filter stops showing the same place several times. "Town of Binghamton" stays its own place.
2. Missing towns: a record with no town gets one only from its OWN address: a known town name in the address,
   or else the ZIP code, using the town most records with that ZIP already carry (only when one town clearly
   dominates that ZIP). Nothing is guessed from the name or the phone.
Every change keeps the old value in town_was and says how in town_source. Idempotent.
Usage: python3 tools/sweeps/town_sweep_dec16.py [broome tioga jefferson] [--dry]"""
import collections, json, re, sys

PREFIX = re.compile(r'^(city|village|town|hamlet)\s+of\s+', re.I)
PREF = {}  # lower-case name -> the spelling most records already use (not all-caps)

def canon(t):
    t = re.sub(r'\s+', ' ', (t or '').strip())
    if not t or t.lower() == 'town of binghamton': return 'Town of Binghamton' if t else ''
    t2 = PREFIX.sub('', t)
    if t2.lower() in PREF: return PREF[t2.lower()]
    if re.fullmatch(r"[A-Za-z' ]+", t2) and (t2.isupper() or t2 != t):  # ALL CAPS or "Village Of X" only; junk left alone
        return ' '.join(w.capitalize() for w in t2.split())
    return t

def learn(live):
    cnt = {}
    for r in live:
        t = PREFIX.sub('', re.sub(r'\s+', ' ', (r.get('town') or '').strip()))
        if t and not t.isupper() and re.fullmatch(r"[A-Za-z' .-]+", t):
            cnt.setdefault(t.lower(), {}).setdefault(t, 0); cnt[t.lower()][t] += 1
    PREF.clear(); PREF.update({k: max(v, key=v.get) for k, v in cnt.items() if sum(v.values()) >= 3})

ZIP = re.compile(r'\b(1[2-4]\d{3})\b')

def main(c, dry):
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8'))
    live = [r for r in M if not r.get('pulled')]
    learn(live)
    # spelling first
    spelled = 0
    for r in live:
        t = r.get('town') or ''
        n = canon(t)
        if t and n != t:
            r.setdefault('town_was', t); r['town'] = n; r['town_source'] = (r.get('town_source') or '') + ' | spelling (Dec 16 sweep)'; r['refresh_card'] = True; spelled += 1
    counts = collections.Counter(r['town'] for r in live if r.get('town'))
    known = [t for t, n in counts.items() if n >= 5 and len(t) >= 4 and t != 'Town of Binghamton']
    known.sort(key=len, reverse=True)
    by_zip = collections.defaultdict(collections.Counter)
    for r in live:
        if r.get('town'):
            for z in ZIP.findall(r.get('address') or ''): by_zip[z][r['town']] += 1
    filled = {'name': 0, 'zip': 0}
    for r in live:
        if (r.get('town') or '').strip(): continue
        a = r.get('address') or ''
        if not re.search(r'\d', a) and not re.search(r',\s*NY', a, re.I): continue  # "By phone", "Delivery", etc.
        hit = next((t for t in known if re.search(r'\b' + re.escape(t) + r'\b', a, re.I)), None)
        how = 'address names the town'
        if not hit:
            z = ZIP.findall(a)
            if z:
                cnt = by_zip.get(z[-1])
                if cnt:
                    top, n = cnt.most_common(1)[0]; tot = sum(cnt.values())
                    if n >= 5 and n / tot >= 0.7: hit, how = top, f'ZIP {z[-1]} ({n} of {tot} records there)'
        if hit:
            r['town'] = hit; r['town_was'] = r.get('town_was', ''); r['town_source'] = (r.get('town_source') or '') + f' | from own address: {how} (Dec 16 sweep)'; r['refresh_card'] = True
            filled['name' if how.startswith('address') else 'zip'] += 1
    if not dry: json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    left = sum(1 for r in live if not (r.get('town') or '').strip())
    towns = len({r['town'] for r in live if r.get('town')})
    print(json.dumps({'county': c, 'spelling_fixed': spelled, 'town_from_address': filled['name'], 'town_from_zip': filled['zip'], 'still_no_town': left, 'distinct_towns': towns}))

if __name__ == '__main__':
    dry = '--dry' in sys.argv
    for c in [a for a in sys.argv[1:] if not a.startswith('--')] or ['broome', 'tioga', 'jefferson']: main(c, dry)
