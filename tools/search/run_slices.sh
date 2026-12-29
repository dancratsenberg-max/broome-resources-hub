#!/usr/bin/env bash
# Start the four phrase-checker slices side by side (Dan, Dec 29, 2026). Each writes its own tagged folder:
#   results/<date>-w1-broome/  -w2-tioga/  -w3-jefferson/  -w4-learned/
# Then the one post-run owner runs:  python3 tools/search/merge_check.py
# Extra args pass through to every slice, e.g.  ./run_slices.sh --limit 50   (a quick trial)
# TABS = browser tabs per slice; 4 slices x 4 tabs is about right for a laptop.
cd "$(dirname "$0")/../.." || exit 1
python3 tools/search/build_master_phrases.py >/dev/null || exit 1
TABS=${TABS:-4}
mkdir -p tools/search/results/logs
for s in w1-broome w2-tioga w3-jefferson w4-learned; do
  nohup python3 tools/search/phrase_check.py --slice "$s" --workers "$TABS" "$@" > "tools/search/results/logs/$s.log" 2>&1 &
  echo "started $s (pid $!) -> tools/search/results/logs/$s.log"
done
echo "check progress: tail -n 3 tools/search/results/logs/*.log"
