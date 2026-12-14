# SQ-M5 — Call links dial the right number (r67, Maxine MX-095), Dec 14

BUG: on topic pages (e.g. Safety & Crisis Help), Find My Situation and Places, the Call link was built by stripping everything
but digits, so "607-771-8888 opt3; CPEP 607-762-2302" dialed 60777188883 (Mobile Crisis P-21280). Same code on all 3 Hubs.
FIX: the Call link dials only the first real phone number in the text (+16077718888). The full text still shows (opt3, CPEP).
Plain numbers dial exactly as before (tested against every listing phone on all 3 Hubs). Impossible numbers (area code 0/1,
all zeros) no longer get a Call link — 5 listings, in 04_desk for Frank/desk.
FILES: 02_files/<county>/topics/*.html (every topic page: 58 Broome, 59 Tioga, 59 Jefferson — one expression changed per page),
02_files/<county>/assets/places.js, 02_files/<county>/assets/situations.js.
TEST: node test_r67.js <this folder> <dir with <county>-phones.json> -> 982 checks, 0 FAIL.
ORDER: the coming header/rail/background package for topic pages will be built ON these topic files - deploy this first or together.
DESK: 04_desk/MX-095-desk-phone-fixes.csv (5 impossible numbers; TI-3752 after-hours instruction; JE-9590 audience label/order).
Crisis block, Quick Exit, urgent66.js, mylist-store.js, page-translate.js untouched. Nothing deployed by Sarge.
