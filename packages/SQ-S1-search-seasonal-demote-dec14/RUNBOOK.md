# SQ-S1 — Search: holiday/seasonal listings no longer rank first (r64), Dec 14

WHAT: On all 3 Hubs, everyday searches ("food pantry", "pantry", "food", "coat") no longer open with Thanksgiving / Christmas /
holiday-basket / toy-drive / back-to-school listings. Those listings still appear, lower down. Searching a seasonal word
("thanksgiving basket", "christmas", "toys", "holiday food", "gift baskets") gives exactly the same results as today.
Nothing is removed from any result list (test compares the full set of listings found, before vs after).
Example, Tioga "food pantry": before = Park Terrace Thanksgiving baskets (Nov 21), Project Neighbor holiday baskets, Valley holiday schedule;
after = Valley Food Pantry, Bread of Life Food Pantry, Berkshire Helping Hands Food Pantry.

ORDER: apply after SQ-J2 (file = tools/make_r64.py run on SQ-J2's phase20-search.js, which already has the r57 pantry-typo fix).
FILES: 02_files/<county>/phase20-search.js for broome, tioga, jefferson.
TEST: python3 test_r64.py <this folder> <SQ-J2 folder> <dir with <county>-index.json from live /phase20-search-index.json> → 105 checks, 0 FAIL.
tools/search_harness.js runs the page's own rank() on the real index.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.

NOTE for desk/Frank (not changed here): Broome's index carries Tioga listings (P-8576 Park Terrace Food Pantry, Apalachin;
P-8578 Valley Food Pantry, Waverly). Flagged, not removed.
