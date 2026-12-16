# Newsroom, Pulse and events: recovery, connections, handoff (Vinny, Wed Dec 9 2026, evening)
Branch `claude/2026-12-09-newsroom-connections` (based on main). **Nothing deployed. No Cloudflare, GitHub-settings or account change was made.** Dan has final authority.

## 1. What was recovered (nothing rebuilt)
Otis's Drive package `from-otis-pulse-news-and-comic-dec9.zip` (Drive id `1Q18aKQJ93b1W4U7wLcvwpuxyaXOEsJhT`, sha256 `973ce0193c84f54487a28a05c16ddde553ea2a99a9847a09d586a02df3084076`) is committed **verbatim** as the first commit, under `specials/community-events/` (31 files: the Community and Live Events page, Pulse mockup, `feed-worker/` Cloudflare Worker with D1 schema, RSS/iCal/TEC parsers, Pulse editions, daily comic, classifieds, desk page, and tests). It is Otis's code; my changes are separate commits.
Other records read (Drive ids): news channel order `1oL65fEfaLWiZKWb76w9ENPdBal-K-w11`; Pulse look and editions approved `1AqhM8oS83Vxp2-_mIDIx6R4H096kPIVx`; news page build `1v8v45uFrh2GKJfNjX9J3RfGwBTsJPEdf`; GitHub and Cloudflare facts `1IsOisjidYc7SH6lSy0SdcV6g3W1jz7RM`; Cloudflare uses `1BnU2LSL7ebwg0HCpni2JMmNqp8LE5tCI`; untapped list `1bdQXxnPRioFYT2Ahcxhta1wA9eiLEHLW`; Runt's sweep leads (`FOR-RUNT-job30-news-sweep-leads-dec9-*.md`, folder `1sTzOr_kizPxf-ue0UXs4O2EGIIBQ1QYs`).

## 2. Connected versus disconnected (from the records; I could not see Cloudflare itself)
| Piece | State |
|---|---|
| County sites on Cloudflare Pages (`*-resources-hub.pages.dev`), resourcehubs.org DNS, Workers Paid plan | Connected (Deeds, Dec 7 and Dec 8 notes). Unverified by me: the Cloudflare export R7 (deployment dates, domains, Worker) is still outstanding. |
| Deploys | Desk-side `deploy_county.py` with the desk's Pages token. GitHub is **not** connected to Cloudflare. |
| Events/news feed Worker `brh-events` | Code and tests only. Not deployed: no D1 database, no `DESK_KEY`, no `BRIDGE_SECRET`. (This settles the Dec 8 conflict: the mockup's "already on Cloudflare" is wrong; Otis's status and `wrangler.toml` say not set up.) |
| Pulse page | **Not wired.** `news-channel/mockup.html` shows hard-coded demo editions and never calls `/api/pulse`. Only the Events page tries `/api/events` (when `window.BRH_EVENTS_FEED` is set or the Worker is routed at the same site). |
| News collection | Tied-in RSS sources are fetched by the Worker (WNBF, WBNG, Broome County). Runt's Facebook and group sweeps are markdown files in Drive: **no path into the Worker**, by design (no automated Facebook collection); leads enter by hand through the desk page `/desk`. |
| Site watcher Worker | Built, undeployed (waits on D1 and an admin token). |
| Alerts bridge (`/api/bridge/heads-up`) | Code only; needs `BRIDGE_SECRET`. |

## 3. Connections prepared in this branch (tested, not seated)
1. **Late-edition catch-up** (`feed-worker/src/news.js`). Before: an edition was built only if a timer tick fell in the first 15 minutes of 6, 12 or 5, and Cloudflare crons do not retry, so one missed tick meant a missing edition. Now: if a county's stored edition is older than the latest scheduled one, build it late, at most one attempt per county per 30 minutes; if every source fails the last good edition stays untouched (already Otis's rule). Tests: `test/catchup.mjs` (5 checks).
2. **Page client** `newsroom/pulse_client.cjs` (`window.BRHPulseClient.load({county, url, fetch, storage})`). Shows the live edition with its time; if the Worker is down or answers badly it shows the **last good edition with its date and a plain sentence** ("The newest update did not come through. Showing the noon edition from Wednesday, December 9, 12:05 PM."); never replaces a newer saved edition with an older one; plain empty state if nothing was ever saved. Writes only its own key `brh_pulse_last_<county>`; never touches `brh_mylist`, Quick Exit or the crisis numbers (a test enforces it).
3. **Edition check** `newsroom/edition_check.mjs --base https://<worker>`: the 6 / 12 / 5 audit as software, one line per county (ok, late, missed, no_edition, unreachable), exit 1 on a miss. It calls only the Pulse Worker's own `/api/pulse`.
Tests: `node --test tests/newsroom.test.mjs` (7 pass) and `cd specials/community-events/feed-worker && npm test` (23 + 11 + 5 checks pass; Node 22, `node:sqlite` built in, no installs, no network).

## 4. Wiring steps still to do (Otis / desk; Dan authorizes Cloudflare changes)
1. Cloudflare (Dan's login, desk executes): `wrangler d1 create brh-events`; paste the id into `wrangler.toml`; `wrangler d1 execute brh-events --remote --file=schema.sql`; `wrangler secret put DESK_KEY` (and `BRIDGE_SECRET`); `wrangler deploy`. The cron `*/15 * * * *` is already in `wrangler.toml`. Confirm the Workers AI binding for the comic.
2. Route the Worker at `/api/*` on each county site (or set `window.BRH_EVENTS_FEED`), so pages call `/api/pulse?county=<county>` on their own origin.
3. Pulse page: replace the hard-coded editions in `news-channel/mockup.html` with `BRHPulseClient.load(...)` and render `label` under the masthead. Keep Quick Exit, crisis numbers and My List untouched.
4. After deploy run `node newsroom/edition_check.mjs --base <worker url>` at about 6:30, 12:30 and 5:30 and name any miss the same day.
5. Preview first, never production, until Dan says so.
**Rollback:** the Worker: `wrangler rollback` to the previous version, or remove the route (pages fall back to the saved last edition, then the plain empty state). The page: re-deploy the previous Pages deployment. I did not verify today's exact Cloudflare rollback steps; confirm them in current Cloudflare docs before relying on them.

## 5. Dependencies
None added. Node 22+ for the tests (`node:sqlite`). `wrangler` is needed only by whoever deploys, on their own machine; I installed nothing.

## 6. Not proven
Nothing ran against Cloudflare, real feeds or a browser. Source feeds are fixtures. The page client is unit-tested only. Facebook-derived items cannot be automated and are not claimed.

## 7. Restart point (next session)
Do not repeat the recovery above. Next, in order:
1. Re-read this file and the last section of `docs/RESTART_CHECKPOINT.md` (recovery-docs branch); fetch `'+refs/heads/claude/*:refs/remotes/origin/claude/*'`.
2. **GitHub and the three county sites:** the live baseline is unresolved. Drive folder `01_CURRENT_LIVE_ZIPS` (id `1pnCWDyupmeI_Hn_Yy1Tw44RAKw-t0MGb`) holds `BRH-*-phase403.zip` (Dec 4; 50.5, 42.4, 40.8 MB) while its own description says Phase 384 is live and a Phase 315 set is older; Johnny says Phase 403 is not today's baseline. Only a Cloudflare export (R7) or the desk's current tree settles it: ask for it, do not guess. Then build `tools/tree_intake.mjs` (scan an incoming tree with `security/scan.mjs`, refuse master CSVs and secrets, hash every file, compare with the last manifest, run `tools/predeploy_check.mjs`), write the source-structure, staging, deploy and rollback procedures and a workflow template. Reuse #25, #27, #28, #31, #39 and #40. Question for Dan: Pages projects made by direct upload may not be switchable to Git deploys (verify in current docs); a GitHub Action that runs `wrangler pages deploy` needs a Cloudflare token stored in GitHub, an account change only Dan can approve.
3. **Technology and Tools Department with Frank:** write the working structure (intake, discovery brief, test, hand-off); start with repetitive AI work software can replace (edition audit done; next: link checks, the nightly events pull, the zero-result search log).
4. Independent testing of the crisis and search corrections (Sally's addendum, a second grader, Frank's sealed set).
