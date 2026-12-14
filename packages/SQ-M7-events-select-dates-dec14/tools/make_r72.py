#!/usr/bin/env python3
"""make_r72.py <events.js (SQ-M2 version)> <out> — events that run on select dates (Maxine MX-203, Jungle Bells).
- An event may carry "days": ["2026-12-17", ...] in data/events.json. Then Today / Tomorrow / Weekend / This week / the month calendar
  show it only on those days, and "Add to my calendar" exports the next listed day (or the day you picked).
- An event with no "days" whose description says it runs on "select dates" exports with the note
  "Runs on select dates only - check the dates before you go." Nothing else changes. Idempotent."""
import sys
src, out = sys.argv[1], sys.argv[2]; s = open(src, encoding='utf-8').read()
if '/*r72*/' not in s:
    A1 = "function on(e,day){return e.d<=day&&(e.e||e.d)>=day}"
    assert s.count(A1) == 1, 'on anchor'
    s = s.replace(A1, "function on(e,day){/*r72*/if(e.days&&e.days.length)return e.days.indexOf(day)>=0;return e.d<=day&&(e.e||e.d)>=day}", 1)
    A2 = "var end=add(TODAY,7);return e.d<=end&&(e.e||e.d)>=TODAY}"
    assert s.count(A2) == 1, 'week anchor'
    s = s.replace(A2, "var end=add(TODAY,7);if(e.days&&e.days.length)return e.days.some(function(x){return x>=TODAY&&x<=end});return e.d<=end&&(e.e||e.d)>=TODAY}", 1)
    A3 = "if(w==='all')return (e.e||e.d)>=TODAY;"
    assert s.count(A3) == 1, 'all anchor'
    s = s.replace(A3, "if(w==='all')return (e.days&&e.days.length)?e.days.some(function(x){return x>=TODAY}):(e.e||e.d)>=TODAY;", 1)
    A4 = "function ics(e){var dd=(st.day&&on(e,st.day))?st.day:(e.d<TODAY&&(e.e||e.d)>=TODAY?TODAY:e.d),"
    assert s.count(A4) == 1, 'ics anchor'
    s = s.replace(A4, "function ics(e){var nx=(e.days&&e.days.length)?(e.days.filter(function(x){return x>=TODAY})[0]||e.days[e.days.length-1]):'',dd=(st.day&&on(e,st.day))?st.day:(nx||(e.d<TODAY&&(e.e||e.d)>=TODAY?TODAY:e.d)),", 1)
    A5 = "'DESCRIPTION:'+((s&&!e.en?'End time not listed - check with the organizer. ':'')+"
    assert s.count(A5) == 1, 'desc anchor'
    s = s.replace(A5, "'DESCRIPTION:'+((!(e.days&&e.days.length)&&e.e&&e.e!==e.d&&/select dates/i.test(e.desc||'')?'Runs on select dates only - check the dates before you go. ':'')+(s&&!e.en?'End time not listed - check with the organizer. ':'')+", 1)
open(out, 'w', encoding='utf-8').write(s)
