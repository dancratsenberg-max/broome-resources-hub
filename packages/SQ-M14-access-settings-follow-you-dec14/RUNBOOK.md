# SQ-M14 — Bigger text / Plainer colors follow you across the whole Hub (r85, Maxine MX-105 / MX-209 / MX-210 / MX-596), Dec 14

ROOT CAUSE (found Dec 14 in live files): the Hub has two Access-setting stores. Homepage and tool pages (shell.js: home,
Find My Situation, My List, Ask, Calendar, Read My Letter) save in 'brh-acc'. Shelf, category, door and search pages (their
own inline script) save in 'brh_a11y'. So Bigger text on the homepage reverted to 16 px on the pantry shelf, and Plainer colors
went back to blue. Weather, Bus Planner, Before You Go, Events and Support have no Access panel and ignored both.
FIX (01_shared/assets/signin-bar.js — the one script every page loads; same file on all 3 Hubs):
- A small bridge appended to SQ-T1's signin-bar.js keeps the two stores in step: any change on any page is written to both.
- On load it applies the saved setting through the page's own Access controls (so each page styles itself as it already
  does), or, on pages with no Access panel, applies the same body styles the shelf pages use (125% / 87.5% text,
  black & white, night dim, calm motion).
- Settings saved before this deploy: an "on" from either store is honored; Bigger beats Smaller if both were on.
  After deploy the homepage's choice wins any disagreement, so turning a setting off carries too.
- Writes nothing when nobody turned anything on. Storage blocked = does nothing. No Quick Exit or crisis code touched.
FILES: 01_shared/assets/signin-bar.js — built ON SQ-T1's signin-bar.js (deploy this one in place of SQ-T1's; T1's page files unchanged).
TEST: node test_r85.js <this folder> -> 21 checks, 0 FAIL (runs the LIVE shelf Access script and the LIVE homepage shell Access
  code against the bridge). SQ-T1's own test with this file: node test_r71.js ... -> 870 checks, 0 FAIL.
SALLY RE-WALK (phone width): Home -> Access -> Bigger text + Plainer colors -> Food pantries shelf -> Weather -> Bus Planner
  -> back Home -> turn both off on the shelf -> Home shows them off.
NOT DONE (Engineering): one Access system instead of two (build_site.py inline script -> shared); Bigger text enlarging the
  urgent actions themselves (MX-089).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
