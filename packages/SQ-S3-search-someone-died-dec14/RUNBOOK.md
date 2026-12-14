# SQ-S3 — Search: "someone died" questions (r69, Maxine MX-001..010), Dec 14

BEFORE (live): "I can't afford to bury my mom" -> Mom's House / Mom's Little Shop / Moms Club; "my dad died what do I do first" ->
First Call For Help / a school CPR class / a church; "my kids lost their dad" -> daycare, Ulta brow bar; "my child is grieving" -> daycare.
AFTER (each county's OWN listings, ids in tools/death69-config.json):
- can't afford burial / funeral / cremation -> county DSS burial card first (P-074, TI-1832, JE-4487)
- death certificate -> county registrar card first (P-8591, JE-4785; Tioga has none -> gap to Frank)
- kids lost a parent / survivor benefits -> Social Security survivors card first (P-582, TI-4528; Jefferson has none -> gap)
- "my dad died what do I do first" -> certificate, burial-assistance and survivors cards first
- "my child is grieving" -> grief/bereavement help
Under the pinned cards only death-related listings are kept (no daycare, salons, pets). Other searches unchanged (tested).
FILES: 02_files/<county>/phase20-search.js. ORDER: SQ-J2 -> SQ-S1 -> SQ-S2 -> this (each builds on the last).
TEST: python3 test_r69.py <this folder> <SQ-S2 folder> <index dir> tools/search_harness.js -> 118 checks, 0 FAIL.
DESK: 04_desk/death-and-safety-desk-items.csv (Find My Situation S0213/S1926 lead order, competing burial numbers, TI-4528 and
TI-4327 shelving, two gaps for Frank, P-26084 naming). Find My Situation data is desk-held, so its order is the desk's change.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
