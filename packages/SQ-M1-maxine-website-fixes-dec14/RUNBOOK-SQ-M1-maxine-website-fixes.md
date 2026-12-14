# SQ-M1: Maxine website-breaking fixes, batch 1 (Sarge, Dec 14 2026)
Source: MAXINE-INTAKE-dec14.csv (Pen Pals / SARGE QUEUE). BUILD AND PACKAGE ONLY. Masters untouched. Desk deploys all 3 same session.
No full county trees are available to Sarge, so two of these ship as TREE TOOLS the desk runs on each county tree before deploy (tested here on 40 live pages per Hub).

## 1. MX-183 "101 Situations" -> "Find My Situation" in menus and links (all 3)
tools/relabel_r59.py <county tree>  (add --dry to count first). Only the text of links pointing at door/101-situations.html changes; URLs unchanged.
Sample: Broome 71 / Tioga 72 / Jefferson 79 links on 40 pages each. One page heading ("Needs checklist: 101 Situations") left as is (not a link) - desk call.
Test: python3 -I test_relabel_r59.py <tree before> <tree after>  (sample: 476 checks, 0 FAIL)

## 2. MX-626 / MX-616 card website links out of date (all 3)
tools/fix_card_links_r60.py <county tree> <county listings.json> <changes.csv>. A listing card's website link is updated to the listing's current website
when they really differ (scheme/trailing slash ignored). Dead links with no valid listing website are FLAGGED in the CSV, not removed.
Sample: Broome 12 updated / 2 flagged, Tioga 1 updated (TI-3780 Mobile Crisis -> tiogacountyny.gov mh-contacts) / 1 flagged (TI-1885), Jefferson 0.
Test: python3 -I test_card_links_r60.py <before> <after> <listings dir> (sample: 133 checks, 0 FAIL)
Note: SQ-J2 already fixed the same staleness in search results (data/search-contacts.json); this fixes the cards on the pages themselves.

## 3. MX-203 Calendar export date (Broome only: events.js exists only on Broome's Community & Live Events page)
02_files/broome/assets/events.js: "Add to my calendar" now exports the day shown (or today for an event already running), not the event's first day (Jungle Bells exported Dec 3).
Test: node test_r58_events.js 02_files/broome/assets/events.js -> 5/5; the live file fails 2/5.

## Desk / Frank (listing data, not code)
- P-011 Broome after-hours line: website is the bare iCarol root (404). Needs the listing website fixed or removed (desk).
- TI-1885: card links tiogacountyny.com (dead) and listing has no valid website (desk).
- JE-9747 East Hills (Jefferson): old link 404 (Maxine). JE-9772 HEAP/Office for the Aging: link returned 403, verify (Frank).
- Empty shelves residents hit: Broome Unemployment assistance (MX-016), Jefferson Holiday Meals (MX-435), Jefferson Rental applications & waiting lists (MX-451). Cross-mapping from own listings (Engineering), not filled here.
## Waiting on a browser (Sally/Maxine re-walk lane): Situations popup at phone width (MX-078/083), weather widget, Support pill duplicates, Find My Situation panel size, Events alignment.

Rollback: redeploy previous deployment per Hub.
