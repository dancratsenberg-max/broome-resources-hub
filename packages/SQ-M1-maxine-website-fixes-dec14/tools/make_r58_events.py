#!/usr/bin/env python3
"""make_r58_events.py <events.js> <out> - calendar export uses the day being viewed (or today, for an event already running) instead of the event's first day."""
import sys
s=open(sys.argv[1],encoding='utf-8').read()
old="function ics(e){var dt=e.d.replace(/-/g,''),"
new="function ics(e){var dd=(st.day&&on(e,st.day))?st.day:(e.d<TODAY&&(e.e||e.d)>=TODAY?TODAY:e.d),dt=dd.replace(/-/g,''),/*r58: export the day shown, not the first day of a running event*/"
if new not in s:
    if s.count(old)!=1: sys.exit('r58: ics() anchor not found exactly once')
    s=s.replace(old,new)
open(sys.argv[2],'w',encoding='utf-8').write(s)
