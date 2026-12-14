#!/usr/bin/env python3
"""make_r83.py <live community-calendar.js> <calendar83.js> <out>
Community Calendar (Maxine MX-053, MX-057, MX-138, MX-147):
- Every event gets "Copy link": /calendar/?d=<date>&ev=<id>[&t=<start>] opens the calendar on that date with that event
  outlined and focused. If it is gone from that date, the page says so instead of failing quietly.
- "Add to phone calendar": times carry the New York time zone; no invented end time (was: +1 hour when none was listed,
  e.g. Dec 17 Diverse Abilities exported 1-2 p.m.); two shows that share an id on one day export their own time;
  start times like 9:30 are no longer dropped to all-day.
Same file on all 3 Hubs. Idempotent."""
import sys
src, tpl, out = sys.argv[1:4]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(tpl, encoding='utf-8') as fh: NEW = fh.read()
if '/*r83:' not in s:
    A = []
    def rep(old, new):
        global s
        assert s.count(old) == 1, ('anchor', old[:60]); s = s.replace(old, new, 1)
    rep("""return '<li class="cc-item'+(cancelled?' is-cancelled':'')+'">""",
        """return '<li class="cc-item'+(cancelled?' is-cancelled':'')+'"'+(e.kind==='event'?' data-ev="'+esc(e.id)+'" data-st="'+esc(e.start||'')+'" tabindex="-1"':'')+'>""")
    rep("""'<button type="button" class="cc-btn" data-ics="'+esc(e.id)+'" data-date="'+d+'">Add to phone calendar</button>'""",
        """'<button type="button" class="cc-btn" data-ics="'+esc(e.id)+'" data-date="'+d+'" data-st="'+esc(e.start||'')+'">Add to phone calendar</button><button type="button" class="cc-btn" data-link="'+esc(e.id)+'" data-date="'+d+'" data-st="'+esc(e.start||'')+'">Copy link</button>'""")
    rep("else if(b.dataset.ics)ics(b.dataset.ics,b.dataset.date);", "else if(b.dataset.ics)ics(b.dataset.ics,b.dataset.date,b.dataset.st);else if(b.dataset.link)copyLink(b);")
    i = s.index('function ics(id,d){'); j = s.index('function onKey(e){')
    s = s[:i] + NEW + s[j:]
    rep("function init(){var t=today(),p=parse(t);", "function init(){var t=QP.d||today(),p=parse(t);")
    rep("load().then(render)}", "load().then(function(){render();focusLinked()})}")
    rep("""load().then(function(){render();var s=$('[data-d="'+S.sel+'"]',box);(s||$('.cc-x',box)).focus()})}""",
        """load().then(function(){render();var s=$('[data-d="'+S.sel+'"]',box);(s||$('.cc-x',box)).focus();focusLinked()})}""")
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
