#!/usr/bin/env python3
"""Dec 17, 2026 (Sarge): the same place listed twice on the same folder. Two cards on one shelf are treated as the
same place (never when both give different street addresses: those are two locations) when their names normalize to the same text (case, punctuation, Inc/LLC/Corp, 'The', '&'/'and' ignored)
AND they share the town or the phone digits. The richer card (more filled-in fields, longer description) stays;
the other is pulled and points at the one that stayed. Idempotent. Usage: shelf_dupes_dec17.py [--dry]"""
import json, re, sys, collections
DRY = '--dry' in sys.argv
STOP = r'\b(inc|incorporated|llc|pllc|pc|corp|corporation|co|company|the|of|ltd|ny|new york)\b'
def norm(n):
    n = (n or '').lower().replace('&', ' and ')
    n = re.sub(r'\(.*?\)', ' ', n); n = re.sub(r'[^a-z0-9 ]+', ' ', n); n = re.sub(STOP, ' ', n)
    return re.sub(r'\s+', ' ', n).strip()
def digits(p): d = re.sub(r'\D', '', p or ''); return d[-10:] if len(d) >= 10 else ''
def akey(a):
    a = (a or '').lower().replace('.', ' ')
    m = re.match(r'\s*(?:station \d+:\s*)?(\d+)[-\d]*\s+(?:(?:north|south|east|west|n|s|e|w|upper|lower)\s+)?([a-z]+)', a)
    return (m.group(1), m.group(2)) if m else None
def town(r): return (r.get('town') or '').strip().lower()
FIELDS = ('address', 'phone', 'website', 'hours', 'email', 'description', 'schedule', 'who', 'apply', 'cost')
def rich(r): return sum(1 for f in FIELDS if r.get(f)) * 1000 + len(r.get('description') or '')
out = {}
for c in ['broome', 'tioga', 'jefferson']:
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8'))
    groups = collections.defaultdict(list)
    for r in M:
        if r.get('pulled'): continue
        k = norm(r.get('name'))
        if len(k) < 4: continue
        for s in r.get('shelves') or []: groups[(s, k)].append(r)
    pulled = 0
    for (s, k), rs in groups.items():
        if len(rs) < 2 or s.startswith('meetings-and-support-groups'): continue  # same group name, different meeting = keep both
        rs = sorted(rs, key=rich, reverse=True); keep = rs[0]
        for r in rs[1:]:
            if r.get('pulled'): continue
            same = (town(r) and town(r) == town(keep)) or (digits(r.get('phone')) and digits(r.get('phone')) == digits(keep.get('phone'))) \
                   or (not town(r) and not digits(r.get('phone')))
            ka, kb = akey(r.get('address')), akey(keep.get('address'))
            if ka and kb and ka != kb: same = False   # two real addresses = two locations
            if not same: continue
            if set(r.get('shelves') or []) - set(keep.get('shelves') or []):
                continue  # the thinner card also sits on another shelf the kept card isn't on; leave it
            pulled += 1
            if not DRY: r['pulled'] = f"Same place as {keep['id']} on the same folder; kept the fuller card. Dec 17 Sarge."
    if not DRY: json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    out[c] = pulled
print(out)
