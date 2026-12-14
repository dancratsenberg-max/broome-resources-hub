# SQ-S9 — Search: family drinking, court letters/tickets, library cards, bus-hub trips (r89, Maxine MX-410/414, MX-587/591, MX-398, MX-496), Dec 14

BEFORE (on SQ-S8): "family member drinking help" -> Camp Lejeune / military family-member programs (Broome, Jefferson);
"court letter", "I got a traffic ticket" -> Subway, Burger King on Court St, trailer park, air traffic control, Got Mulch;
"library card" (Tioga) -> a museum, the sheriff, a greeting-card shop; "BC Junction to UHS Wilson" -> hospital sharps disposal.
AFTER (02_files/<county>/search/phase20-search.js, built ON SQ-S8; runs only when no earlier route matched):
- A family member drinking / using -> Al-Anon / Alateen / Nar-Anon first (Broome, Tioga); Jefferson has no Al-Anon listing,
  so alcohol & substance-abuse councils and the AUD support group (Frank gap already filed). Military "family member" programs out.
- Court letter / summons / traffic, speeding or parking ticket / pay a fine / small claims / have court -> Broome P-028 Court
  Help Center, P-9682 CourtHelp; Tioga TI-3497 County Court; Jefferson JE-8889 Watertown City Court, JE-9396 Justice Courts;
  then other courts and law libraries. Restaurants on Court St, apartments, trailer parks, ball courts stay out.
- Library card -> libraries (Broome: P-27248 BCPL first — Maxine trusts it for the branch call over P-035 — then P-035).
- A trip naming a bus hub (BC Junction, transfer station, bus station) -> the SQ-S7 transit route.
- Anything with crisis or violence words is not caught here. Everything else unchanged.
Search chain: ... -> SQ-S7 -> SQ-S8 -> SQ-S9 (deploy S9's phase20-search.js).
TEST: python3 -I test_r89.py <this folder> <SQ-S8 folder> <index dir> <search_harness.js> -> 654 checks, 0 FAIL
  (incl. ~130 phrases — crisis, trips, outages, story time, shelter, food, benefits — identical to SQ-S8).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
