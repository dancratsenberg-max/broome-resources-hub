# SQ-S8 — Search: "my power is out" and "story time" (r84, Maxine MX-032 / MX-035 / MX-393), Dec 14

BEFORE: "my power is out" -> Nanticoke Gardens, Camp Serenity, "Out of county" (Broome); craft night, fitness (Tioga);
marina, pizza, ice cream (Jefferson). "power outage" -> an MMA gym, power-washing, Power Sports. "toddler story time" ->
Tutor Time (Broome), Time Warp Tavern (Jefferson).
AFTER (02_files/<county>/search/phase20-search.js, built ON SQ-S7):
- Power out / outage / no electricity / lights out / lines down -> the electric utility's listing and county emergency
  management first:  Broome P-23046 NYSEG, P-748 Office of Emergency Services, P-8548 Ready Broome alerts app;
  Tioga TI-4375 NYSEG life-support & outage contact, TI-4374 Office of Emergency Management; Jefferson JE-8893 Emergency
  Management (no usable National Grid listing yet — Frank gap). Only utility / emergency-management cards follow.
- Power out + oxygen / CPAP / medical equipment -> the utility's life-support or critical-customer listing first
  (Broome P-511, Tioga TI-4375). Shut-off and bill words keep the existing shut-off route (HEAP etc.).
- Story time / toddler time / storytime -> library story-time listings first (Tioga TI-4455, Jefferson JE-4808), then
  libraries; library food pantries, cafes and school libraries stay out.
- Everything else unchanged (113 phrases incl. crisis, trips, shelter, food, benefits: identical full results to SQ-S7).
Search chain: ... -> SQ-S6 -> SQ-S7 -> SQ-S8 (deploy S8's phase20-search.js).
TEST: python3 -I test_r84.py <this folder> <SQ-S7 folder> <index dir> <search_harness.js> -> 513 checks, 0 FAIL.
DESK/FRANK: 04_desk/DESK-outage-storytime-r84.csv.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
