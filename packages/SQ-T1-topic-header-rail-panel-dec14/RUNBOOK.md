# SQ-T1 — Topic pages: Dan's Medication & Coverage critique, universal (r71), Dec 14

1. SIGN IN LEFT, SUPPORT TOP RIGHT, ONE SUPPORT (01_shared/assets/signin-bar.js -> /assets/signin-bar.js, all 3 Hubs, every page):
   Sign in (or your name + Sign out) sits in the left corner; "Support the Hub" alone top right; the duplicate Support pills
   (shell pill row, topic header) are removed once the bar is up. Quick Exit buttons are not touched.
2. PICTURES ON THE TOOLS RAIL (01_shared/assets/hub-data.js -> /assets/hub-data.js): every tool on every topic's "Tools for this
   section" rail gets a picture — existing Hub pictures only (map: tools/toolpics-r71.json; each verified present on all 3 Hubs).
   Tested for every topic slug on all 3 Hubs.
3. FIND A DOCTOR BOX + BACKGROUND + BREADCRUMB (02_files/<county>/topics/*.html — built ON SQ-M5's topic files, so they also carry
   the call-link fix; these SUPERSEDE SQ-M5's topic files):
   - "Find a doctor" style boxes shrink to their content (max 760px) as dark-glass panels; text/link contrast >= 4.5:1 even over white.
   - River header uses the homepage treatment (center 45%, navy overlay instead of the pale-to-royal wash) and fades into the page
     at the bottom, so no hard seam.
   - Breadcrumb shows "<- Home" instead of repeating the page title (title still read by screen readers).
   Plainer colors / night view / forced colors keep their own look.
AFTER COPYING PAGE FILES: run SQ-B1's tools/add_canvas_r61.py <tree> again (idempotent) — these files come from live pages.
TEST: node test_r71.js <this folder> 03_check/toolspots 03_check/pics-on-all-3-hubs.json <SQ-M5 folder>/02_files -> 870 checks, 0 FAIL.
NOT CHANGED / FOR DAN OR A BROWSER RE-WALK:
- Quick Exit shows twice on topic pages (shell + page header). Quick Exit is protected, so I left both. Dan's call.
- "Show me around" is not on topic pages; nothing to move.
- Fixed Top / Quick Exit overlapping the side rails when scrolled, and header height on phones: need a browser (Sally/Maxine re-walk).
- Find a doctor placement: kept in place but compact. Moving it below search/listings is a one-line change if Dan prefers.
- ENGINEERING: shell-top is stamped by build/tools/build_site.py. Carry the topic-r71 style into the topic template/build source
  so a rebuild doesn't drop it. signin-bar.js and hub-data.js are plain assets.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge. Visual sign-off: Sally/Maxine.
