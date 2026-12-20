#!/usr/bin/env python3
"""Pull the public iCal feeds in tools/events/feeds.json into each county's events calendar
(sites/<county>/data/events96-index.json + events96-saved.json). Runs in GitHub Actions each morning.
- Hand-entered events (no "feed" key) are always kept as they are.
- Feed events are replaced on every run: only today through 60 days out, cancelled ones dropped.
- A feed that fails to load keeps its events from the last good run, so a bad night never empties the calendar.
- Descriptions are cut to a short plain-text line; the event's own page is linked for the details.
Usage: python3 tools/events/ics_pull.py [county ...]   (or --file county feedname path.ics to test offline)"""
import json, os, re, sys, hashlib, datetime as dt, urllib.request, html
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
try:
    from zoneinfo import ZoneInfo; NY = ZoneInfo('America/New_York')
except Exception: NY = None
DAYS = 60
def unfold(t): return re.sub(r'\r?\n[ \t]', '', t)
def unesc(v): return v.replace('\\n', ' ').replace('\\N', ' ').replace('\\,', ',').replace('\\;', ';').replace('\\\\', '\\')
def when(prop, val):
    """-> (date 'YYYY-MM-DD', time 'HH:MM' or '') in New York time."""
    m = re.match(r'(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?', val)
    if not m: return '', ''
    y, mo, d, h, mi, s, z = m.groups()
    if h is None: return f'{y}-{mo}-{d}', ''
    t = dt.datetime(int(y), int(mo), int(d), int(h), int(mi))
    if z and NY: t = t.replace(tzinfo=dt.timezone.utc).astimezone(NY)
    return t.strftime('%Y-%m-%d'), t.strftime('%H:%M')
def parse(text, feed, county):
    out = []
    for block in re.findall(r'BEGIN:VEVENT(.*?)END:VEVENT', unfold(text), re.S):
        f = {}
        for line in block.strip().splitlines():
            if ':' not in line: continue
            k, v = line.split(':', 1); key = k.split(';')[0].upper()
            f.setdefault(key, (k, v))
        if 'SUMMARY' not in f or 'DTSTART' not in f: continue
        if f.get('STATUS', ('', ''))[1].strip().upper() == 'CANCELLED': continue
        if 'RRULE' in f: continue
        if re.search(r'\b(closed|closure|closing)\b', f['SUMMARY'][1], re.I): continue  # closures aren't events  # repeating rules are skipped rather than guessed at
        d, st = when(*f['DTSTART']); e, et = when(*f['DTEND']) if 'DTEND' in f else ('', '')
        if not d: continue
        if feed.get('category') == 'Library' and d[5:] in feed.get('closed_days', ['12-25']): continue  # library closed that day (Maxine Dec 18: Christmas Day Mahjong at Coburn); recurring programs still post it
        if e and not et and e > d:  # all-day DTEND is the day after
            e = (dt.date.fromisoformat(e) - dt.timedelta(days=1)).isoformat()
        title = unesc(f['SUMMARY'][1]).strip()
        desc = html.unescape(re.sub(r'<[^>]+>', ' ', unesc(f.get('DESCRIPTION', ('', ''))[1])))
        desc = re.sub(r'\s+', ' ', desc).strip()
        if len(desc) > 160: desc = desc[:157].rsplit(' ', 1)[0] + '…'
        loc = re.sub(r'\s+', ' ', unesc(f.get('LOCATION', ('', ''))[1])).strip(' ,')
        if len(re.sub(r'\b(NY|New York|USA|United States)\b|[\d,\s]', '', loc)) < 4: loc = feed['where']  # a bare "NY" says nothing
        url = f.get('URL', ('', ''))[1].strip() or feed['url'].split('?')[0]
        uid = f.get('UID', ('', title + d))[1]
        rec = {'id': 'event-' + hashlib.sha1(f'{county}|{uid}|{d}'.encode()).hexdigest()[:24], 'title': title, 'date': d,
               'start_time': st, 'end_time': et, 'location': loc, 'description': desc or f"{feed['name']} event. See the library's page for details.",
               'url': url, 'category': feed['category'], 'feed': feed['name']}
        if e and e != d: rec['end_date'] = e
        out.append(rec)
    return out
def window(evs, today):
    last = today + dt.timedelta(days=DAYS)
    return [e for e in evs if (e.get('end_date') or e['date']) >= today.isoformat() and e['date'] <= last.isoformat()]
def write(county, feed_events, failed):
    p = os.path.join(ROOT, 'sites', county, 'data', 'events96-index.json')
    old = json.load(open(p)) if os.path.exists(p) else []
    keep = [e for e in old if not e.get('feed') or e['feed'] in failed]
    allv = keep + feed_events; seen = set(); evs = []
    for e in sorted(allv, key=lambda e: (e['date'], e.get('start_time') or '', e['title'])):
        k = (e['title'].lower(), e['date'], e.get('start_time'))
        if k in seen: continue
        seen.add(k); evs.append(e)
    json.dump(evs, open(p, 'w'), ensure_ascii=False, indent=1)
    sp = os.path.join(ROOT, 'sites', county, 'data', 'events96-saved.json')
    json.dump([{'id': e['id'], 'title': e['title'], 'address': e.get('location', ''), 'website': e.get('url', '')} for e in evs], open(sp, 'w'), ensure_ascii=False)
    print(county, 'events now', len(evs), '| from feeds', len(feed_events), '| kept by hand', len([e for e in keep if not e.get('feed')]), '| feeds failed', sorted(failed))
def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'ResourceHubs-events/1.0 (+https://resourcehubs.org)'})
    with urllib.request.urlopen(req, timeout=40) as r: return r.read().decode('utf-8', 'replace')
if __name__ == '__main__':
    cfg = json.load(open(os.path.join(ROOT, 'tools/events/feeds.json')))
    today = dt.datetime.now(NY).date() if NY else dt.date.today()
    if sys.argv[1:2] == ['--file']:
        c, name, path = sys.argv[2:5]; feed = next(f for f in cfg[c] if f['name'] == name)
        for e in window(parse(open(path).read(), feed, c), today): print(e)
        sys.exit()
    for c in sys.argv[1:] or [k for k in cfg if not k.startswith('_')]:
        got, failed = [], set()
        for feed in cfg[c]:
            try:
                txt = fetch(feed['url'])
                if 'BEGIN:VCALENDAR' not in txt: raise ValueError('not a calendar')
                evs = window(parse(txt, feed, c), today); got += evs; print(' ', feed['name'], len(evs))
            except Exception as ex:
                failed.add(feed['name']); print(' ', feed['name'], 'FAILED', ex)
        write(c, got, failed)
