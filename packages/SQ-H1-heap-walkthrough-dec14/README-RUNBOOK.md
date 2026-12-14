# SQ-H1 (r93) — HEAP step-by-step walkthrough, all three Hubs
From Sarge, Dec 14, 2026. Dan's direction (myBenefits steal list): the Hub walks someone through the whole application. Tested; ships on my own route once it opens (Dan's standing go).

## Files (per Hub)
- **NEW** guides/apply-for-heap.html: the walkthrough.
- **CHANGED** sub/money-bills-and-benefits--utility-and-heating-help.html: one link box above the listings, "Applying for HEAP? Walk through it step by step." Nothing else on the page changes.

## What the page does
One question per screen, with "Step N of 7" shown (myBenefits doesn't show progress; we do). Each step has a "why we ask" line.

The steps:
1. What HEAP is.
2. SNAP / Temporary Assistance: you may get HEAP automatically, so check your status first.
3. Anyone 60+: the office for the aging helps with the form.
4. Heat out or shutoff notice: Emergency HEAP opens Jan 4, 2027; before then, call the county and say it's a heating emergency. Points to the Safety page for emergency numbers; no crisis numbers on this page.
5. Income check: the family-of-four example; heat included in rent still counts.
6. What to have ready, with what to do if something's missing and how homebound people can apply.
7. Four ways to apply: online (myBenefits), mail (LDSS-3421), in person, phone.
8. What happens after: links Read My Letter, gives the county office with tap-to-call, and saves it to My List (the office's listing id: Broome P-124, Tioga TI-2904, Jefferson JE-4683, plus the OFA listing where one exists).

Without JavaScript, every step shows as one plain page. When printed, all steps print.

## Facts and sources (checked Dec 14, 2026; also printed on the page)
- **Season, amount, income, emergency date** (NY Governor release, Nov 2, 2026): opened Nov 2, 2026; first come, first served; up to $1,086; family of four up to $6,852 a month ($82,230 a year); Emergency HEAP from Jan 4, 2027.
- **Season end:** "through April 16, 2027, or until funding is exhausted" (Onondaga County DSS and NYC pages).
- **County details, each from the county's own page:**
  - Broome: HEAP Unit 607-778-1100, M–F 11–3; option 6 to apply by phone; 60+ apply at the Office for Aging (607-778-2411, the OFA listing P-7770); SNAP/TA households may be automatic.
  - Tioga: address and mailing address from Tioga County pages. The phone, 607-687-8300, is the DSS main line from the Hub's own listing (Tioga resource guide).
  - Jefferson: 315-785-3229 to apply, check status or get a mailed form; OFA 315-785-3191 for 60+; mail to 250 Arsenal St.
- **Homebound applicants and authorized representatives:** OTDA GIS 25DC093.

## How it was built (and the new deploy finding)
- Bases (03_base/) are the live page sources. I rebuild them from the live site (undoing Cloudflare's email scrambling and its injected analytics tag), then match each one byte for byte to Cloudflare's own file hash for the current deployment (03_base/cloudflare-hashes-dec14.json). All six matched.
- tools/make_h1.py rebuilds everything from tpl/ and 03_base/.
- tools/test_h1.js: 91 checks, 0 failures. Covers:
  - no unfilled placeholders, one heading
  - no crisis numbers on the page, and only that county's own phone numbers (no cross-county)
  - Quick Exit button and script byte-identical to the base page
  - My List store and sign-in bar still load
  - sources shown
  - a full click-through of every step (progress, focus moves to each heading, answers, emergency date, four ways to apply, Save to My List, Start over clears everything)
  - the shelf page equals the live source plus the one box

## Gaps (Pen Pals)
- Tioga has no office-for-the-aging HEAP number on the Hub or in what I checked, so the 60+ step tells Tioga residents to ask Social Services which office handles it. That's a parity gap for Frank/desk.
- Tioga's DSS phone comes from the 2021 resource guide. Sally: verify 607-687-8300 is still the HEAP line.
