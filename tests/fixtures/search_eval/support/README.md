# Support files to re-run the search evaluator (preserved so a restart does not lose them)
- `make_plans.js <search-plus.js> <queries.json> <out.json>`: builds the per-system plans (library, search-plus, combined, draft) for a list of sentences. Crisis uses the DEPLOYED `kind()` logic: set `BRH_URGENT_KIND` or have the crisis fixture from PR #35/#37 in the tree.
- `search-plus.fixed.js`: MY test copy of Otis's search-plus (regex fixes tuned to the census). Not the live file. Pass the deployed file instead once the desk exports it (D-1/D-3).
- `patch_library.json`: the word library (Patch v1.1) as read Dec 9. `qs_v2.json`, `qs_trades.json`: the sentence lists for `spec_v2.json` and `spec_trades.json`.
Run: `node tools/search_eval.mjs --corpus <master.csv> --spec tests/fixtures/search_eval/spec_v2.json --plans <plans.json>`. Master CSVs are never committed; read the Dec 9 Broome master from Drive (file id in docs/RESTART_CHECKPOINT.md).
