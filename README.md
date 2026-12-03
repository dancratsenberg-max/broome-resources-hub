# broome-resources-hub

The build and tooling home for the Broome Resources Hub (Broome / Tioga /
Jefferson county resource sites). This repo exists so the site source and its
automation live in one versioned place — version history and rollback instead
of ZIP drift.

## What lives here

- `watcher/` — the Python site watcher (`site_watcher.py`): visits every site
  in `watcher/sites.csv` (3,959 sites), keeps a snapshot history in SQLite
  (`watcher.db`, committed back by the workflow after each run), and writes a
  dated "what changed" report under `watcher/reports/`. It flags phone, email,
  address, hours, closure-wording, and content changes so listings can be
  reviewed only where something actually changed.
- `.github/workflows/site-watcher.yml` — runs the watcher in GitHub Actions.

## Where the data of record lives (NOT here)

This repo is the build/watcher home, **not** a data master. The masters of
record stay where they are:

- County master lists (the current 37,192-record set: Broome 23,672 · Tioga
  3,865 · Jefferson 9,655) — held desk-side; the count of record lives in the
  Master Data Authority Notice in Pen Pals (Google Drive). Never grade
  against a number copied into this repo.
- The live sites are built from the masters and deployed to Cloudflare Pages
  (broome-resources-hub, tioga-resources-hub, jefferson-resources-hub).
- `watcher/sites.csv` is the watcher's load file, produced by the seed
  pipeline (`merge_sites.py`) from the masters. It is an input, not a master.

## State (Dec 3, 2026)

- Watcher placed and fixed per the Data Automation review of the mass-farming
  package (email/address changes now diffed; snapshot page text pruned so the
  history DB does not grow without bound; checks stay sequential by design).
- **Schedule: OFF.** The workflow runs only when started by hand
  (Actions tab → Site watcher → Run workflow, with an optional site limit).
  The run cadence was never set; that is a later decision. Do not add a cron
  trigger until it is.
- Site source will move here as the build's home going forward; until a build
  lands as a commit here, the live sites still come from the existing build
  trees.
