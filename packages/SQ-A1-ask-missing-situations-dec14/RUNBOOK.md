# SQ-A1 — Ask: missing situations for Tioga and Jefferson (r62), Dec 14

WHAT: Adds the Ask situations that Broome has and Tioga / Jefferson lack, filled ONLY from each county's own listings.
- Jefferson +12: shutoffs, medical rides, eviction/landlord, rent/deposits, lost job, work this week, record + job, family housing,
  affordable/accessible housing, housing after denial, free tax prep, school supplies.
- Tioga +7: bicycles, eviction/landlord, rent/deposits, substance use treatment, lost job, work this week, record + job.
- Every item's name, phone, website and description is copied from that county's listing (IDs in <county>-added-situations-listing-ids.json).
- Existing situations, extras and tools unchanged (test proves byte-equal data apart from the appended situations).

GAPS (flagged, not filled — no Broome borrowing):
- Jefferson: "Food for diabetes and other medical diets" and "Get menstrual or incontinence supplies" — no Jefferson listing names the service. For Frank.
- Tioga: bicycles and work-this-week have 1 listing each.

FILES: 02_files/tioga/ask/data.js, 02_files/jefferson/ask/data.js (replace ask/data.js). Broome untouched.
Works with or without SQ-J2 (data only). Build on top of the same day's county copies.

TEST: python3 test_r62.py <this folder> <listings dir> <SQ-J2 folder> <words dir> → 295 checks, 0 FAIL.
Johnny's sentences now lead correctly on Jefferson and Tioga ("power about to get shut off", "ride to my doctor's appointment",
eviction, behind on rent, lost job, work today, record + job). Crisis and child-safety panels unchanged.

DEPLOY: desk, deploy_county.py, all three counties same session. Nothing deployed by Sarge. Masters untouched.
Phone-width look: Sally/Maxine re-walk.
