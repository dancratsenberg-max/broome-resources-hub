# SQ-M7 — Events that run on select dates (r72, Maxine MX-203), Dec 14

BEFORE: Jungle Bells (ev3, select dates Dec 3-27) exported Dec 3 (live) / today, Monday Dec 14 (after SQ-M1) — a night it is closed.
AFTER (02_files/broome/assets/events.js, built ON SQ-M2's events.js — deploy this one in its place):
- An event may carry "days": [...] in data/events.json. Today / Tomorrow / Weekend / This week / All / the month calendar show it only
  on those days, and "Add to my calendar" exports the next listed day (or the day the person picked).
- No "days" but the description says "select dates": the calendar note says "Runs on select dates only - check the dates before you go."
- Every other event behaves exactly as SQ-M2 (r58 day fix, r65 end-time fix kept; tested).
DESK: 04_desk/events-days-suggestion.csv — ev3's days as written in its own description. Desk confirms with the organizer, then adds
"days" to data/events.json. (Data change is the desk's; I didn't touch data.)
TEST: node test_r72.js <this folder> -> 9 checks, 0 FAIL.
DEPLOY: desk, deploy_county.py (Broome file; Tioga/Jefferson have no events.js). Nothing deployed by Sarge.
