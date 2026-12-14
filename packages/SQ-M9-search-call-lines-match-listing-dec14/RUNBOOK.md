# SQ-M9 — Search Call lines match the listing (r77, Maxine "One Correction Everywhere"), Dec 14

Search's "Call ..." line comes from data/search-contacts.json, not from the listing. Where the two share no number at all, the
listing's phone is now used (websites untouched, no phone added that the listing lacks). Mostly 7-digit numbers with no area code
(those never got a Call link) plus a few stale numbers, e.g. Tioga TI-2009 Valley Food Pantry (570) 888-8826 -> 607-565-8718,
TI-3139 garbled 6076874222313 -> 607-687-4222, Jefferson JE-8023 Daytime Warming Center (315) 788-0825 -> (315) 755-0822.
Every change is listed in 04_desk/<county>-contact-phone-changes.csv.
FILES: 02_files/<county>/data/search-contacts.json — built ON SQ-J2's search-contacts.json (deploy this one in its place).
TEST: python3 test_r77.py <this folder> <SQ-J2 folder> -> 0 FAIL.
DESK: 04_desk/master-phone-fix.csv — JE-4754 Watertown Urban Mission still carries the old 315-782-8840 in the master; fixing the
master fixes Search, Find My Situation and My List together. Masters untouched by me.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
