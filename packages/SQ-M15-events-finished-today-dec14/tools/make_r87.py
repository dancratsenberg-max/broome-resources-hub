#!/usr/bin/env python3
"""make_r87.py <SQ-M7 events.js> <events87-insert.js> <out>
Community & Live Events (Maxine MX-474 / MX-475): an event whose listed end time has passed today no longer shows under
"Happening today", "Today", "This weekend", "Next 7 days" or "All upcoming". Today = New York date and time.
Events with no listed end time are not guessed at (they stay). Month calendar unchanged. Built ON SQ-M7. Idempotent."""
import sys
src, ins, out = sys.argv[1:4]
with open(src, encoding='utf-8') as fh: s = fh.read()
with open(ins, encoding='utf-8') as fh: I = fh.read()
R = [("var TODAY=iso(new Date());\n", None),
 ("if(w==='all')return (e.days&&e.days.length)?e.days.some(function(x){return x>=TODAY}):(e.e||e.d)>=TODAY;if(w==='today')return on(e,TODAY);",
  "if(w==='all')return (e.days&&e.days.length)?e.days.some(function(x){return x>TODAY||(x===TODAY&&!overToday(e))}):((e.e||e.d)>TODAY||((e.e||e.d)===TODAY&&!overToday(e)));if(w==='today')return stillOn(e,TODAY);"),
 ("if(w==='weekend')return weekend().some(function(d){return on(e,d)});var end=add(TODAY,7);if(e.days&&e.days.length)return e.days.some(function(x){return x>=TODAY&&x<=end});return e.d<=end&&(e.e||e.d)>=TODAY}",
  "if(w==='weekend')return weekend().some(function(d){return stillOn(e,d)});var end=add(TODAY,7);if(e.days&&e.days.length)return e.days.some(function(x){return (x>TODAY||(x===TODAY&&!overToday(e)))&&x<=end});return e.d<=end&&((e.e||e.d)>TODAY||((e.e||e.d)===TODAY&&!overToday(e)))}"),
 ("list('#ev-today',sortEv(EV.filter(function(e){return on(e,TODAY)})),", "list('#ev-today',sortEv(EV.filter(function(e){return stillOn(e,TODAY)})),")]
if '/*r87*/' not in s:
    for old, new in R:
        assert s.count(old) == 1, old[:50]
        s = s.replace(old, old + I if new is None else new, 1)
with open(out, 'w', encoding='utf-8') as fh: fh.write(s)
