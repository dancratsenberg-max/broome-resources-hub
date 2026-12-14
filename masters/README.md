# masters/ — the listing record

One JSON file per county. The site is built FROM these files, one direction:
`python3 tools/hub_build.py build <county>` → listings.json, cross-placed shelf cards, and a full
place page for every listing (/place/<id>).

Columns the old Drive CSV masters never had: `lane`/`sub` (home shelf), `shelves` (every shelf a
record sits on; the first is home), `date_checked`, `placed_by`.

Created Dec 14, 2026 from the live site data (the newest record at the time; the Drive CSVs were
Dec 10). A copy goes to Drive 03 — Listings & Research / MASTERS for the crew. Changes come in
through INTAKE, then into this file, then the build.
