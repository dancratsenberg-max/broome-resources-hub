# SQ-J1: Shelter tonight pages get tappable intake numbers (Sarge, Dec 14 2026)
Source: Johnny FOR-SARGE-Johnny-2026-12-14.md section 2 (BLOCKER). Priority 1, critical website fix.
BUILD AND PACKAGE ONLY. Not deployed. Desk deploys all 3 Hubs in the same session. Masters untouched.

## Change (2 pages per Hub, all 3 Hubs)
- door/help-right-now--shelter-tonight-and-extreme-weather-shelter.html and sub/emergency-shelter--shelters-tonight.html get a
  "Need a place to stay tonight? Call first" block right under the heading, above the folders / listings.
- Each line: big tappable Call button (tel:), label, short note, link to that listing's row.
  - Broome: Daytime 607-778-1100 (P-076 DSS) · After hours 607-778-3885 (P-011)
  - Tioga: Daytime 9-5 (607) 687-8500 · After hours (607) 687-1010 Sheriff option 1 to DSS on-call (both TI-4439) · DSS main 607-687-8300 (TI-4361)
  - Jefferson: Daytime (315) 785-3000 (JE-8024 DSS) · Overnight warming center Nov-Apr (315) 782-4470 (JE-8022)
- Numbers and notes come only from each county's own listings (make_sh49.py refuses anything else). No crisis numbers. No bed promise.
- Nothing else on the pages changes. Quick Exit unchanged.

## Gaps / decisions (not filled)
- Jefferson has NO after-hours DSS line in our listings. Johnny found 315-786-6721 ("JCDSS Housing Program after hours") in a county Sheriff PDF; needs Frank to verify it's current and the desk to add a listing. Then add one line to tools/shelter-intake-config.json and rebuild.
- Broome row P-131 shows "or online." as its town (address text "...or online." leaks into the summary). Desk master fix.
- Tioga's two Code Blue rows (TI-4438, TI-4439) differ; not merged (Johnny: check scope first).

## Desk steps
1. python3 -I test_sh49.py <packet> <dir with <county>-listings.json from /data/<county>/listings.json> → FAIL 0.
2. If listings changed since Dec 14, rebuild: python3 -I tools/make_sh49.py <county> tools/shelter-intake-config.json <listings.json> <live door page> <live sub page> 02_files/<county>
3. Copy 02_files/<county>/ over each county tree. Parity check before and after. Deploy all 3 same session.
4. Sally re-walk at phone width: Home → Shelter tonight → tap each number (do not place calls; confirm the dialer opens). Maxine spot-check numbers vs listings.
Rollback: redeploy previous deployment per Hub.

## Test (Dec 14): test_sh49.py 97 checks, 0 FAIL.
