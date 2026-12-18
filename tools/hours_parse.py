#!/usr/bin/env python3
"""Turn a place's own hours text into weekly times, only when it is plain (Sarge, Dec 17).
"Tue and Thu 3-4 PM; Wed 6-7 PM" -> [{day:2,start:15:00,end:16:00}, ...]. day: 0=Sun..6=Sat.
Skips anything that is not every week (1st/3rd/last, monthly, summer only, holidays, by appointment, variable,
closed) and any time without AM/PM we can't be sure of. Returns [] when nothing is certain. Never guesses."""
import re
D = {'sun': 0, 'mon': 1, 'tue': 2, 'wed': 3, 'thu': 4, 'fri': 5, 'sat': 6}
DAYW = r'(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?'
DAYN = r'(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?'
SKIPSEG = re.compile(r'\b(1st|2nd|3rd|4th|5th|first|second|third|fourth|last|every other|month|monthly|seniors? only|variable|varies|see description|per food bank|summer|school year|semesters?)\b', re.I)
# Dec 17 Sarge (Dan: Jefferson's Salvation Army soup kitchen didn't show): a note AFTER the weekly times ("... Thanksgiving Meal:
# call for hours", "... emergency help by appointment") no longer throws the weekly times away; the clause is cut at the note.
SOFT = re.compile(r'\b(closed|appointment|call for|holidays?|thanksgiving|christmas|by request|except)\b', re.I)
SKIPALL = re.compile(r'volunteer|summer only|(?:daily|every day)[^.;]{0,40}except|except\s+(?:on\s+)?(?:sun|mon|tue|wed|thu|fri|sat)|\b20\d\d\b|not open during|seasonal', re.I)
T = r'(\d{1,2})(?::(\d{2}))?\s*(a\.?m?\.?|p\.?m?\.?|n(?:oon)?\b)?'
RANGE = re.compile(T + r'\s*(?:-|–|—|to)\s*' + T, re.I)
def _ap(s):
    if not s: return None
    s = s.lower().replace('.', '')
    return 'n' if s.startswith('n') else s[0]
def _min(h, m, ap):
    h = int(h); m = int(m or 0)
    if h > 12 or m > 59: return None
    if ap == 'n': return 12 * 60 + m if h == 12 else None
    if ap == 'a': return (0 if h == 12 else h) * 60 + m
    if ap == 'p': return (12 if h == 12 else h + 12) * 60 + m
    return None
def _times(seg):
    out = []
    for m in RANGE.finditer(seg):
        h1, m1, a1, h2, m2, a2 = m.groups(); a1, a2 = _ap(a1), _ap(a2)
        if not a2: continue
        e = _min(h2, m2, a2)
        if e is None: continue
        if a1: s = _min(h1, m1, a1)
        else:
            s = _min(h1, m1, 'p' if a2 in ('p',) else 'a')
            if a2 == 'p' and (s is None or s >= e): s = _min(h1, m1, 'a')
            if a2 == 'n': s = _min(h1, m1, 'a')
        if s is None or s >= e: continue
        out.append(('%02d:%02d' % divmod(s, 60), '%02d:%02d' % divmod(e, 60)))
    return out
def _days(seg):
    seg = re.sub(r'\b(through|thru|to)\b', '-', seg, flags=re.I)
    ds = []
    for m in re.finditer(DAYW + r'(?:\s*(?:-|–)\s*' + DAYW + r')?', seg, re.I):
        a = D[m.group(1).lower()]
        if m.group(2):
            b = D[m.group(2).lower()]; i = a
            while True:
                ds.append(i)
                if i == b: break
                i = (i + 1) % 7
        else: ds.append(a)
    return ds
def parse(text):
    t = str(text or '').strip()
    if not t or SKIPALL.search(t): return []
    if re.search(r'24\s*/\s*7|24 hours', t, re.I): return [{'day': d, 'start': '00:00', 'end': '23:59'} for d in range(7)]
    t = re.sub(r'(\d)\s*noon', r'\1pm', t, flags=re.I).replace('12n', '12pm')
    t = re.sub(r'(-|–|—|\bto)\s*noon\b', r'\1 12pm', t, flags=re.I)
    t = re.sub(r'\((?:in|ex)cluding[^)]*\)', ' ', t, flags=re.I)                    # "(including holidays)", "(excluding federal holidays)"
    t = re.sub(r'\s*(?:,|and|/|&)\s*(?:federal\s+)?holidays\b', ' ', t, flags=re.I)     # "Saturday, Sunday and holidays: 10-4" keeps the weekend
    # "Mon Closed", "Sat-Tue: Closed", "closed Sundays", "(closed Wednesdays)": drop the closed days themselves before anything else
    t = re.sub(DAYN + r'(?:\s*(?:-|–|—|&|and|to)\s*' + DAYN + r')?\s*:?\s*(?:are\s+|is\s+)?closed\b', ' ', t, flags=re.I)
    t = re.sub(r'\(?\bclosed\s+(?:on\s+)?' + DAYN + r'(?:\s*(?:-|–|—|&|and)\s*' + DAYN + r')?s?\b\)?', ' ', t, flags=re.I)
    out = []
    for piece in re.split(r';|\n|\.\s+(?=[A-Z])', t):
        # clauses: commas, or a new day word right after a time ("...6 p.m. TUE 12 p.m...")
        cl = re.split(r',|\s+&\s+(?=\d)|(?<=m)\s+(?=' + DAYN + r'\b)|(?<=m\.)\s+(?=' + DAYN + r'\b)', piece, flags=re.I)
        cl = [c[:SOFT.search(c).start()] if c and SOFT.search(c) else c for c in cl]
        keep = ' , '.join(c for c in cl if c and c.strip() and not SKIPSEG.search(c))
        # walk day groups and time ranges in order; pair each run of days with the run of times next to it
        toks = []
        for m in re.finditer(DAYW + r'(?:\s*(?:-|–|through|thru|to)\s*' + DAYW + r')?|' + RANGE.pattern, keep, re.I):
            g = m.group(0)
            if re.match(DAYW, g, re.I) and not re.match(r'\d', g): toks.append(('d', _days(g)))
            else:
                tt = _times(g)
                if tt: toks.append(('t', tt))
        days, times = [], []
        def flush():
            for d in days:
                for s_, e_ in times: out.append({'day': d, 'start': s_, 'end': e_})
        for kind, v in toks:
            if kind == 'd':
                if days and times: flush(); days, times = [], []
                elif times and not days: pass
                days = days + v
            else:
                if days and times and prev == 'd': pass
                times = times + v
            prev = kind
        if days and times: flush()
    seen = set(); res = []
    for x in out:
        k = (x['day'], x['start'], x['end'])
        if k not in seen: seen.add(k); res.append(x)
    return sorted(res, key=lambda x: (x['day'], x['start']))
if __name__ == '__main__':
    import json, sys
    for c in sys.argv[1:] or ['tioga']:
        for r in json.load(open(f'masters/{c}.json')):
            if r.get('schedule') or not r.get('hours') or r.get('pulled'): continue
            if not any(s.startswith(('food-assistance--', 'community-meals--', 'everyday-essentials--')) for s in r.get('shelves') or []): continue
            p = parse(r['hours'])
            print(r['id'], str(r['hours'])[:90], '=>', ' '.join('%s %s-%s' % ('SMTWTFS'[x['day']], x['start'], x['end']) for x in p) or '-')

# ---- Monthly days (Dec 17 Sarge; Dan: rural church pantries run once or twice a month) ----
NTH = {'1st': 1, 'first': 1, '2nd': 2, 'second': 2, '3rd': 3, 'third': 3, '4th': 4, 'fourth': 4, 'last': -1}
MONTHS = re.compile(r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?!\s*(?:each|every))', re.I)
def parse_monthly(text):
    """'3rd Wednesday of each month, 4-6PM' -> [{'n':3,'day':3,'start':'16:00','end':'18:00'}]. Same caution as parse():
    nothing seasonal, no year, no 'except', and the time must have AM/PM. Returns [] when unsure."""
    t = str(text or '').strip()
    if not t or re.search(r'volunteer|summer|season|\b20\d\d\b|except|varies|variable|call for (?:dates|schedule)', t, re.I): return []
    if MONTHS.search(re.sub(r'\bmonth(ly)?\b', '', t, flags=re.I)): return []   # "January - October: ..." is seasonal
    out = []
    for piece in re.split(r';|\n|\.\s+(?=[A-Z])', t):
        m = re.search(r'\b((?:1st|2nd|3rd|4th|first|second|third|fourth|last)(?:\s*(?:,|and|&)\s*(?:1st|2nd|3rd|4th|first|second|third|fourth|last))*)\s+(' + DAYN + r')(?:\s+of\s+(?:each|every|the)\s+month|\s+monthly|\s+each\s+month)?', piece, re.I)
        if not m: continue
        ns = [NTH[x.lower()] for x in re.findall(r'1st|2nd|3rd|4th|first|second|third|fourth|last', m.group(1), re.I)]
        day = D[m.group(2)[:3].lower()]
        rest = re.sub(r'(\d)\s*noon', r'\1pm', piece[m.end():], flags=re.I)
        rest = re.sub(r'(-|–|—|\bto)\s*noon\b', r'\1 12pm', rest, flags=re.I)
        tt = [x for g in RANGE.finditer(rest) for x in _times(g.group(0))]
        if not tt: continue
        for n in ns:
            for s_, e_ in tt: out.append({'n': n, 'day': day, 'start': s_, 'end': e_})
    return out
def monthly_dates(rule, start, days=60):
    """Dates (datetime.date) in the next `days` days that match {'n','day'} (0=Sun)."""
    import datetime as _dt
    res = []
    for i in range(days):
        d = start + _dt.timedelta(days=i)
        if (d.weekday() + 1) % 7 != rule['day']: continue
        nth = (d.day - 1) // 7 + 1
        last = (d + _dt.timedelta(days=7)).month != d.month
        if rule['n'] == nth or (rule['n'] == -1 and last): res.append(d)
    return res
