# SQ-S5 — Maxine's errand walks in plain words on Search (r75), all 3 Hubs, Dec 14

22 everyday errands now lead with the right kind of help in each county (each tested on all 3 Hubs), e.g.:
worried about a child -> NYS child abuse hotline (P-677 / TI-2871; Jefferson: national line, NYS line missing -> Frank);
scam/neglect of an elderly parent -> Adult Protective Services; "my husband keeps drinking" -> Al-Anon;
eviction notice / court date -> eviction defense / arrears help; lost EBT card -> ebtEDGE (Broome) / county DSS;
fair hearing -> DSS + appeals/legal aid; apply for SNAP; wheelchair ride -> paratransit; "I just lost my job" -> unemployment / career center;
work clothes; job training; "my mom needs help at home" -> NY Connects; diapers / formula (not "Shelters tonight");
enroll my son in school; can't afford child care -> CCAP; no insurance -> free / community health clinic; sick kid on the weekend ->
walk-in / urgent care; anxiety -> mental health clinic (Jefferson: Citizen Advocates); cheap dentist; birth certificate -> municipal
clerks / Watertown registrar; "where do I vote" -> Board of Elections.
Crisis words are never rerouted (tested). Ordinary searches unchanged (tested), except "work boots", which now leads with work
clothing help (intended).
FILE: 02_files/<county>/phase20-search.js — built ON SQ-S4's search file (chain ... SQ-S3 -> SQ-S4 -> this). Deploy this one.
TEST: python3 test_r75.py <this folder> <SQ-S4 folder> <index dir> tools/search_harness.js -> 259 checks, 0 FAIL.
FRANK: 04_desk/errand-gaps-for-frank.csv — listings these errands need but a county doesn't have (Jefferson NYS child-abuse
hotline first). Masters untouched.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
