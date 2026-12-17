#!/usr/bin/env python3
"""Dec 16, 2026 (Sarge): drop impossible schedule slots from the masters (end 50:00, 92:00, end before start).
These came from phone numbers read as times and made 'Open now' claims wrong. Old list kept in schedule_was. Idempotent.
Usage: python3 tools/sweeps/bad_times_sweep_dec16.py [counties] [--dry]"""
import json, sys
def ok(s):
    try:
        h1, m1 = map(int, s['start'].split(':')); h2, m2 = map(int, s['end'].split(':'))
        return 0 <= h1 <= 23 and 0 <= h2 <= 24 and m1 <= 59 and m2 <= 59 and s['end'] > s['start'] and 0 <= int(s['day']) <= 6
    except Exception: return False
def main(c, dry):
    p = f'masters/{c}.json'; M = json.load(open(p, encoding='utf-8')); n = slots = 0
    for r in M:
        v = r.get('schedule')
        if isinstance(v, list) and v and not all(ok(s) for s in v):
            keep = [s for s in v if ok(s)]; slots += len(v) - len(keep); n += 1
            r.setdefault('schedule_was', v); r['schedule'] = keep; r['refresh_card'] = True
    if not dry and n: json.dump(M, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print({'county': c, 'records': n, 'bad_slots_dropped': slots})
if __name__ == '__main__':
    dry = '--dry' in sys.argv
    for c in [a for a in sys.argv[1:] if not a.startswith('--')] or ['broome', 'tioga', 'jefferson']: main(c, dry)
