# SQ-M2 — Maxine MX-047 "Pass the Help" handoff fixes (r65), Dec 14

1. Take With Me on SEARCH results now hands over the exact card (e.g. /sub/food-assistance--food-pantries.html#r-TI-2009),
   not the whole results page. Shelf/sub-page cards keep working as before. Off-site links are never used.
   File: 01_shared/assets/card-tools.js -> /assets/card-tools.js on all 3 Hubs (same file on all three today).
2. My List "Copy my plan" / "Text my plan" now lists each saved place with its phone and a link that opens its exact card.
   Files: 02_files/<county>/my-list/index.html and new 02_files/<county>/data/<county>/card-links.json (small id -> card page map,
   built from that county's own live search index by tools/build_card_links_r65.py; every listing covered).
   If the map can't load, the plan copies exactly as it does today (names only).
3. Broome Events "Add to my calendar": writes the end time only when the listing gives one; otherwise no invented end time and the
   calendar note says "End time not listed - check with the organizer."  File: 02_files/broome/assets/events.js
   ORDER: this events.js is built on SQ-M1's events.js (r58 date fix) - apply SQ-M1 first.

TEST: node test_r65.js <this folder> <dir with <county>-index.json from live /phase20-search-index.json> -> 31 checks, 0 FAIL
(includes: live card-tools.js reproduces Maxine's finding; every listing's My List link equals its search card link on all 3 Hubs).
Not changed: mylist-store.js, urgent66.js, page-translate.js, Quick Exit, crisis block, resource IDs, source links.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge. Phone-width look: Sally/Maxine re-walk.
