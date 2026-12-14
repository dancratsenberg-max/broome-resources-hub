# SQ-S6 — "The Second Visit": already applied / missed interview / one more paper (r79, Maxine MX-015..027), Dec 14

BEFORE: coming back to an unfinished case had no door. "I missed my HEAP interview" in Find My Situation led with Adult Protective
Services; Search for "they asked me for one more paper for my SNAP" led with One More Round Express; Ask matched nothing.
AFTER, all 3 Hubs:
- Search: "I already applied for HEAP", "I missed my HEAP interview" -> that county's HEAP office first (P-124 / TI-4413 / JE-4683).
  "they asked me for one more paper for my SNAP", "how do I check my application status", "I need to renew my medicaid" -> county DSS first.
- Ask: a new situation "I already applied: check my case, a missed interview, or a paper they asked for", built only from those
  listings, with: "Use the deadline and the phone number on your notice first. If you lost the notice, call the office below and ask
  about your case." It never says to apply again, and asks for nothing to be uploaded to the Hub.
- Job applications ("I applied for a job and haven't heard back") are not caught. Everything else unchanged on Search and Ask (tested).
FILES (deploy these in place of the earlier ones):
- 02_files/<county>/search/phase20-search.js — built ON SQ-S5 (search chain ... -> SQ-S5 -> this).
- 02_files/<county>/ask/index.html and ask/data.js — built ON SQ-S4's Ask files.
TEST: python3 test_r79.py (args in its header) -> 198 checks, 0 FAIL.
DESK (Find My Situation data is desk-held): situation S0959 should ask which program before naming a desk (Maxine MX-017/027).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
