# SQ-A2 — Ask: tax help and school supplies (r63), Dec 14

WHAT: On all 3 Hubs, "free tax help", "file my taxes", "impuestos", "school supplies", "backpack" questions now find the
"Free tax preparation and tax credits" and "School supplies and school clothing" situations (before: Debt Counseling / Clothing only, or nothing).
Same code change on all three Hubs: two new word lists (tax, supplies), two labels, two manual links. No listing data changed.

ORDER: apply after SQ-J2 (this file = tools/make_r63.py run on SQ-J2's ask/index.html). Jefferson also needs SQ-A1 (it adds Jefferson's tax and school-supply situations).
FILES: 02_files/<county>/ask/index.html for broome, tioga, jefferson.
TEST: python3 test_r63.py <this folder> <SQ-J2 folder> <ask data dir> <words dir> → 66 checks, 0 FAIL.
Every other tested answer is unchanged, including the crisis panel, child-safety panel and safety sentences.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge. urgent66.js / mylist-store.js / page-translate.js untouched.
