# broome-resources-hub

The build and tooling home for the Broome Resources Hub (Broome / Tioga /
Jefferson county resource sites). This repo exists so the site source and its
automation live in one versioned place — version history and rollback instead
of ZIP drift.

## What lives here

- `watcher/` — the Python site watcher (`site_watcher.py`): visits every site
  in `watcher/sites.csv` (3,959 sites), keeps a snapshot history in a local
  SQLite file (`watcher.db`, created on the first run; default `--db` path) and
  writes a dated "what changed" report to the `--out-dir` folder (default
  `reports/`). It flags phone, email, address, hours, closure-wording, and
  content changes so listings can be reviewed only where something actually
  changed. Neither `watcher.db` nor any report is in this repo today.
- No GitHub Actions workflow exists in this repo yet (checked Dec 7: there is
  no `.github/` folder). The watcher does not run on any schedule from here.

## Where the data of record lives (NOT here)

This repo is the build/watcher home, **not** a data master. The masters of
record stay where they are:

- County master lists — held desk-side; the count of record lives in the
  Master Data Authority Notice in Pen Pals (Google Drive). Never grade
  against a number copied into this repo. (An older count that was quoted here
  has been removed because it no longer matches the record.)
- The live sites are built from the masters and deployed to Cloudflare Pages
  (broome-resources-hub, tioga-resources-hub, jefferson-resources-hub).
- `watcher/sites.csv` is the watcher's load file, produced from the masters by
  a seed script (`merge_sites.py`) that is not in this repo. It is an input,
  not a master.

## State (Dec 3, 2026; corrected Dec 7, 2026)

- Watcher placed and fixed per the Data Automation review of the mass-farming
  package (email/address changes now diffed; snapshot page text pruned so the
  history DB does not grow without bound; checks stay sequential by design).
  These changes are in `site_watcher.py`; the workflow that was meant to run it
  was never committed.
- **Schedule: OFF.** No workflow is committed here, so nothing runs
  automatically. The watcher can be run by hand with `python watcher/site_watcher.py`.
  The run cadence was never set; that is a later decision. Do not add a cron
  trigger until it is.
- Site source will move here as the build's home going forward; until a build
  lands as a commit here, the live sites still come from the existing build
  trees.
