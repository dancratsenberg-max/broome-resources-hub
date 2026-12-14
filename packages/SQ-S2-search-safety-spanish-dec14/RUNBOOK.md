# SQ-S2 — Search: safety sentences + Spanish everyday needs (r68, Maxine MX-235..255, MX-140), Dec 14

BEFORE (live, all 3 Hubs): "alguien en casa me está asustando" led with Casa Di Bella Salon / CASA-Trinity / Casa Blanca estate;
"someone at home is scaring me" led with home-care companies; "my boyfriend hits me" led with Wegmans Hit the Trail;
"necesito comida" / "refugio esta noche" found nothing.
AFTER: safety sentences (English and Spanish) are searched as "domestic violence" and lead with each county's DV listings;
Spanish needs map to the Hub's own English words (comida -> food pantry, or free meals if tonight/today; refugio -> shelter;
renta -> rent help; calefacción -> heating assistance; trabajo -> jobs; abogado de inmigración -> immigration; médico -> primary care;
pañales -> diapers; ropa -> free clothes). Spanish rules only fire when the search is in Spanish.
Ordinary English searches give exactly the same results (27 queries x 3 Hubs compared, full result sets).
FILES: 02_files/<county>/phase20-search.js. ORDER: built on SQ-S1 (which is built on SQ-J2) — apply SQ-J2, SQ-S1, then this.
TEST: python3 test_r68.py <this folder> <SQ-S1 folder> <index dir> tools/search_harness.js -> 129 checks, 0 FAIL.
NOT FIXED HERE (desk): Broome P-26084 is named "Domestic Violence Hotline" but dials 607-748-5174, the advocacy/counseling line;
Maxine says P-25737 carries the 24-hour 607-754-4340 route. Desk: rename/reorder from the provider's own page. Masters untouched.
Pages still show English headings/buttons in Spanish mode (page-translate.js is protected) — that part is Engineering's.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
