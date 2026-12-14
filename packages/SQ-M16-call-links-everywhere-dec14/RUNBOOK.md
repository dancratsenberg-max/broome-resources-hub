# SQ-M16 — Call links dial the right number everywhere else (r88, follows SQ-M5 / Maxine MX-091, MX-095), Dec 14

BUG (same as SQ-M5, in the places M5 didn't cover): these build the Call link by deleting every non-digit, so a phone field like
"607-777-1939; 607-721-8400; 800-222-5627" dials 30 digits and "607-687-7468 ext 107" dials 13. 740 listings have such phone
text today (Broome 574, Tioga 70, Jefferson 96). Found by scanning every script the 3,004 pages load.
FIXED (Call link now dials the FIRST real 10-digit number; the text on screen is unchanged; 211/988-style short numbers keep
the old behaviour):
- My List page (my-list/index.html, 2 places) — built ON SQ-M2's file
- My List drawer (assets/my-list-drawer.js, 2 places) · Plan (assets/plan.js) · Before You Go (apps/tools/before-you-go.html)
  — built ON SQ-M10's file · Community Calendar weekly rows (assets/community-calendar.js) — built ON SQ-M13's file
- Search situation cards (situation-search.js, Broome) · Today feed (js/today-derived.js, Broome) · offline shelf
  (offline-shelf.html) · workspace (workspace18.js) · pass-1 wiring (assets/brh-pass1-wiring.js)
FILES: 02_files/<county>/... (26 files; Tioga/Jefferson don't have situation-search.js or js/today-derived.js).
  Supersedes: SQ-M2's my-list/index.html, SQ-M10's before-you-go.html, SQ-M13's community-calendar.js (deploy these instead).
TEST: node test_r88.js <this folder> -> 126 checks, 0 FAIL (number cases incl. opt3, two numbers, ext, 211, 988; no
  digit-stripping Call link left; putting the old expressions back gives the base file byte-for-byte; inline scripts parse).
UNTOUCHED: mylist-store.js, urgent66.js, page-translate.js, Quick Exit, crisis block, resource ids.
DESK (data, from the same scan): tap links that can't dial on static pages — P-12469 (074), P-11564 (076), P-16243 (176),
  P-16395 (752), P-21262 (607-131), P-663 (7 digits, no area code), JE-9551 (000) 000-0000.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
