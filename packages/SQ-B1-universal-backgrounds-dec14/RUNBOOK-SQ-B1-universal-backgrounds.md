# SQ-B1: Universal backgrounds, standardized first (Sarge, Dec 14 2026)
Source: Maxine "Backgrounds" (Dec 13) item 1 + shared design standard section 1 + Visual Reverify. BUILD AND PACKAGE ONLY. Masters untouched.
VISUAL SIGN-OFF NEEDED: Sarge has no browser on the live sites tonight. Before deploy, Sally re-walks and Maxine measures on a preview
(desktop + 390 px, all 3 Hubs): Home, Food/Housing/Transportation topics, Find My Situation, Community Groups/directory, Support, category, pantry, Events.

## What it does
1. One owner of the page backdrop: 01_shared/assets/canvas-r61.css, linked LAST on every page.
   Composition = the standard (the Support/pantry treatment already in brh-royal-base.css): #012AAA base, soft highlights at 18% 12% and 82% 24%,
   165deg #0038BB -> #012AAA (52%) -> #0034BC. It outranks every competing page-canvas rule found (hub-pop / hub-glass crackle+marble stacks,
   frosted light canvas, phase17, inline body gradients) so Home, topics, Find My Situation and Community Groups get the same quiet canvas.
2. The royal crackle stays, defined once (same as brh-royal-base.css, opacity .22). DAN/DESIGN CALL: keep or drop the crackle -> un-comment CRACKLE_OFF.
3. Untouched: plainer colors, night, dark, high-contrast, forced colors, print, all component art (county heroes, Broome river, tiles, cards, Events art).
   Calm motion / reduced motion: no fixed backdrop.
4. Broome Events image centered (margin auto; proportions unchanged): 02_files/broome/specials/county-today/index.html, one rule.

## Desk steps (per county tree)
1. cp 01_shared/assets/canvas-r61.css <tree>/assets/
2. python3 -I tools/add_canvas_r61.py <tree> --dry ; then without --dry  (idempotent; adds one <link> as last thing in <head>)
   One sampled Jefferson page has no <head>/<body> (guide/peer-advocacy-workspace.html) and is skipped; desk to check it.
3. Broome only: copy 02_files/broome/specials/county-today/index.html.
4. Tests: python3 -I test_canvas_r61.py <packet> (253 checks, 0 FAIL on 118 live sample pages) ; python3 -I test_events_center.py <packet>.
5. Preview deploy -> Sally/Maxine visual re-walk -> production all 3 same session. Rollback: remove the one <link> (or redeploy previous).

## Not in this batch (Maxine order items 2-5, next)
Homepage crop placements (Winter Help, Pregnancy & New Parents, Outdoor Adventure), the 9 priority topic lead images, the remaining 167 topics,
subfolder art: all need reviewed images (art supply = Dan/design), not code.
