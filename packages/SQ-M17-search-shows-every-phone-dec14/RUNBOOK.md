# SQ-M17 — Search shows the phone for every listing that has one (r90, Maxine MX-067 / MX-073), Dec 14

BEFORE: Search draws its Call / website line from data/search-contacts.json, a separate file that had fallen behind the listings.
2,739 searchable listings that have a phone in the Hub's own listings showed no phone in Search (Broome 1,001, Tioga 343,
Jefferson 1,395) — e.g. Watertown Urban Mission JE-8824 (Maxine MX-067).
AFTER (02_files/<county>/data/search-contacts.json, built ON SQ-M9's file):
- Each missing phone filled from that listing's own record: the FIRST real 10-digit number, written (NNN) NNN-NNNN so Search's
  Call link appears. Impossible numbers are skipped. Missing websites filled from the listing's own http(s) website.
- No existing contact value changed (SQ-M9's phone fixes stand). Only listings that are in the search index. Same file format.
- Review lists: 03_check/<county>/added.csv (id, what was added, the listing's phone text).
- Wrong numbers in the listings themselves stay a desk matter (JE-4701 788-7772, SQ-G1 leaked-note cards, SQ-M16 desk rows).
TOOL: tools/fill_contacts_r90.py — rerun after any listings rebuild so the two files never drift again (Engineering: make it a
  build step). TEST: python3 -I test_r90.py <this folder> -> 5,491 checks, 0 FAIL.
DEPLOY: desk, deploy_county.py, all three same session (replaces SQ-M9's search-contacts.json). Nothing deployed by Sarge.
