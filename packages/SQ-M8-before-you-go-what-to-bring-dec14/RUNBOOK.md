# SQ-M8 — Before You Go: "What to Bring" (r76, Maxine MX-269..288), all 3 Hubs, Dec 14

BEFORE: Before You Go picked a checklist from the shelf name. Shelters and DV hotlines got the apartment-rental list; libraries,
a bus route and story times got "Bring photo ID / Bring a resume"; the career center got "Bring your insurance card".
AFTER (01_shared/apps/tools/six-config.js -> /apps/tools/six-config.js, same on all 3 Hubs):
- Shelters, hotlines, crisis, DV, after-hours lines: "Call first. You do not need papers to ask for help. If you already have an ID or
  papers with you, bring them. Do not wait to gather them. Ask what happens next and where to go."
- Libraries / meeting rooms: ask what the library needs for a card; how to book a room.
- Child care; school districts ("Ask the school district for its registration list before you go"); clinics ("If you have insurance or
  Medicaid, bring the card. If you do not, ask about free or sliding-fee care"); county offices ("Bring photo ID if you have one, and ask
  what else they accept"). Jobs come before health, so "Career counseling" no longer gets the medical list.
- No list anywhere asks for a Social Security card or proof of income.
- 02_files/<county>/apps/tools/before-you-go.html: the heading now says "general tips, not this place's own list. Call ahead to confirm."
TEST: node test_r76.js <this folder> 03_check/listings -> checked against every listing on all 3 Hubs, 0 FAIL.
DESK: 04_desk CSV (misfiled story times and bus route; pantry form + library policy links for Frank).
NOT FOUND: the card wording Maxine quotes as "Often asked to bring ... Not confirmed for this place" is not in the live assets I can read.
Maxine/Sally: send the page URL where it shows and I'll fix that renderer too.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
