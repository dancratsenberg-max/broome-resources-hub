# SQ-M3 — Maxine MX-096 bus shelf (r66), Dec 14

WHAT: On all 3 Hubs, the "Public buses & bus stops" shelf now opens with "Plan a bus trip":
- the county's own Bus Planner (/bus-planner.html, live on all three) as the first, big button;
- "No bus at the time you need?" -> that county's own ride shelves that exist (Broome: taxis, rideshare, volunteer drivers,
  medical rides; Tioga and Jefferson: taxis, volunteer drivers, medical rides). No phone numbers, hours or ride promises added.
FILES: 02_files/<county>/sub/transportation-and-getting-around--public-buses-and-bus-stops.html (rest of page byte-identical to live).
TEST: python3 test_bus66.py <this folder> <dir with <county>-index.json from live search index> -> 43 checks, 0 FAIL.
DESK (04_desk/MX-096-desk-listing-fixes.csv, masters untouched — desk decides):
- P-26422 bus tracker has no web link (Frank to source the operator's tracker page).
- TI-4400 small-business advising sits on Tioga's bus shelf -> re-shelve.
- JE-3083 "Next: tomorrow 7:00 a.m." comes from office information hours, not departures -> relabel.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge. Phone-width look: Sally/Maxine re-walk.
