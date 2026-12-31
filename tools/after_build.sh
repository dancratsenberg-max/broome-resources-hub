#!/bin/bash
# after_build.sh (Sarge, Dec 30 2026): the steps that follow every hub_build, in order, so they are typed once.
# Run from the repo root after the county builds finish. It never commits or pushes.
set -u
if pgrep -f "hub_build.py build" >/dev/null; then echo "A county build is still running. Wait for it; nothing done."; exit 1; fi
D="${1:-$(date '+%b %-d, %Y')}"
python3 tools/unlink_pulled.py broome tioga jefferson
python3 tools/sitemap_pages.py
python3 tools/search_pages.py . --install
python3 tools/guide_chain.py . --install
python3 tools/install_private_session.py .
python3 tools/cat_sweep.py
python3 tools/asked_from_masters.py /tmp/asked_rows.json && python3 tools/asked_build.py . /tmp/asked_rows.json staging/wiki/qfill-returns/rule-rows.json --rules staging/wiki/qfill-returns/RULES.json --date "$D" --install
python3 tools/ga_tag.py; python3 tools/ga_tag.py --check
if grep -lE "741741|838255|273-?8255|Veterans press 1|Veterans Crisis Line" sites/*/index.html; then echo "BANNED crisis number on a home page (listed above). Fix before pushing."; exit 1; fi
python3 tools/staff_names.py
python3 tools/match/build_match.py
git checkout -- sites/*/place/h 2>/dev/null; git clean -fdq sites/*/place/h
echo "after_build done. Still to do by hand: bump the sw cache name in sites/*/sw.js, commit, push, check live."
