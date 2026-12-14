# SQ-S7 — Search: "getting there" trips (r82, Maxine MX-499 / MX-503 / MX-504 / MX-505 / MX-509), Dec 14

BEFORE (live and SQ-S6): a trip typed the way residents say it matched town names, not rides.
  Broome "ride from Whitney Point to Binghamton" -> diaper bank, home decor, rescue mission.
  Jefferson "how do I get to Watertown without a car" -> car washes, Hertz.  Tioga "ride from Spencer to Owego" -> rowing club, fire stations.
AFTER (02_files/<county>/search/phase20-search.js, all 3 Hubs):
- Trip phrases ("ride from X to Y", "bus to ...", "how do I get to ...", "without a car", "need a ride", "is there a bus on Sunday",
  "bus tonight") lead with that county's own transit listings:
    Broome  P-21564 BC Transit dept (BC Transit/Country/Lift), P-9453 BC Country rural, P-18436 GetThere Call Center
    Tioga   TI-3044 Tioga Opportunities transportation referral, TI-4493 CTRAN Route 10 Elmira-Owego
    Jefferson JE-2771 Watertown City Bus (315-785-7772), JE-2297 Jefferson County Public Transit, JE-4593 JCPT Connect
  then other bus / paratransit / volunteer-driver listings. Trucking, charter, school bus garages, health-only ride programs,
  car washes, airport rides and misfiled fair events stay out of this route.
- Medical trips ("ride to the doctor") keep the medical-rides route. Wheelchair trips keep the existing paratransit route.
  Bike/horse/hay/sleigh rides and anything with crisis words are not treated as trips. Everything else unchanged.
- The Hub can't promise a Sunday-night or late ride that doesn't exist (Maxine MX-505); this only puts the real options first.
FILES: 02_files/<county>/search/phase20-search.js — built ON SQ-S6. Search chain: SQ-J2 -> S1 -> S2 -> S3 -> S4 -> S5 -> S6 -> S7 (deploy S7's file).
TEST: python3 -I test_r82.py <this folder> <SQ-S6 folder> <index dir> <search_harness.js>  -> 516 checks, 0 FAIL
  (trip phrases pin-first with nothing off-topic in the top six; ~90 other phrases, crisis ones included, give the identical
  full result order as SQ-S6; only "ride to court" changes, on purpose). Harness: SQ-S6 tools/search_harness.js.
DESK: 04_desk/DESK-trip-listings-r82.csv (misfiles, two cross-county cards in Broome, JE-4701's 788 number, Tioga GetThere gap).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
