# Site Watcher: one authoritative watcher, and whether to keep a fallback
Vinny, Dec 9 2026. Recommendation for the desk. `watcher/` is not edited by Vinny.

## Recommendation
1. **Authoritative: the Cloudflare Worker `hub-site-watcher` + D1** (hourly, repaired Dec 8, replayed 17 known cases with zero false closures). Nothing else produces findings anyone should act on.
2. **Retire the GitHub Actions workflow now.** It is manual-only, has never run, and (when run) commits a database and reports to the repo. It would produce a second, competing findings stream.
3. **Retire the Python copy as a *live* fallback.** Measured Dec 9 against a localhost server: it detects phone/closure changes correctly, but raises `site_down` on any failed fetch (MEDIUM, then HIGH on the second). That is the pre-repair defect behind the 2,129 false alarms (Dec 3–6). Running it beside the Worker would produce conflicting findings by design.
4. **Fallback = cold standby, not a second watcher.** If the desk wants one: (a) copy the repaired Worker source (`wrangler.toml`, `schema.sql`, `src/`, `test.mjs`) into this repo under `watcher-worker/` so it is no longer desk-local only (Catalog F-10); (b) keep the 17-case replay as a `node --test` regression so the repair cannot silently regress; (c) a short rebuild runbook (redeploy the Worker from the repo; D1 export/restore). One watcher runs; the standby is tested but off.
5. **Make silent death visible:** one heartbeat. Last-run time and sites-checked count land somewhere a person looks daily (the standing paper), and a gap over 3 hours is a finding. The Catalog flags F-07/F-18 show the pattern: timers that run and accomplish nothing go unnoticed.
6. **Findings → action:** `tools/watcher_findings_to_review.mjs` turns a findings export into a review file with listing ids. At most one hold reason is proposed ("Source not read", for a site failing 2+ runs); closures, phone and domain changes go to a person.

## Why not repair the Python copy instead
It would have to be re-written to the Worker's three-way standard (confirmed closed / open / unconfirmed, own web presence only), which means maintaining the same logic twice in two languages with two stores, and then reconciling their findings. The only thing the Python copy has that the Worker lacks is a local SQLite history; the D1 history already covers that.

## What I need from the desk (in `docs/DEPS_FOR_DEEDS.md`)
The repaired Worker source and `test.mjs`; one D1 findings export; the decision on items 2 and 3 above.

## Evidence
Worker is live and hourly: desk record (registers 10 DEP-046, 11 INT-009). Python behavior: measured. Worker source: **not read** (desk-local).
