# Trade vocabulary correction (independent of the crisis patch)
Branch `claude/2026-12-09-trade-vocabulary`, based on main. Touches only `search/trade_vocabulary.cjs`, its test and this note. Not wired into any site: Otis owns `search-plus.js` and decides how to seat it (D-16).

**What it fixes.** A resident types the plain trade word ("plumber"); listings say "plumbing". `expand(sentence)` returns the words to search (`terms`), what matched, and a lower-confidence `stems` fallback (welder -> welding) kept separate so the integrator can choose.
**The guard.** "Electric bill / shutoff / HEAP electric" is a utility need and never expands to electricians (6 phrasings tested).
**This is NOT the electrician transportation case.** That case has not been located; it is a separate handoff (D-15). This module neither covers nor replaces it.
**Rulings honoured.** Trades are found by plain name through the same search, basic info only (RULINGS-LEDGER lines 289, 397). One table, one guard, no phrase hunting.
**Tests.** `node --test tests/trade_vocabulary.test.mjs`: 9 tests, all pass. A held-out test names the gaps: symptom wording ("my sink is leaking", "fix my fence", "babysitter") is not handled; only trade names are.
**Not proven.** Not run against live listings or the search evaluator (that lives on PRs #33/#36, not on main). After Otis seats it, run the trades section of `tools/search_eval.mjs` on the stacked tree; expected: trades score up, the other scores unchanged.
**Rollback.** Nothing is deployed. Before merge: close the draft PR. After merge: `git revert -m 1 <merge commit>`.
