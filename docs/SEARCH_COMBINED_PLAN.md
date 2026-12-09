# Combined search: word library + search-plus (draft for Otis's review)
Vinny, Dec 9 2026. **Preparation and testing only. Nothing here is wired, merged or deployed.** Wiring the library into live Ask is Q-24 (Dan's build order) and stays his.

## 1. What was measured (listing level, not category routing)
Corpus: the governing **Dec 9 Broome master, 23,854 listings**, read in place and deleted after (never committed). Tool: `tools/search_eval.mjs`. For each sentence a system produces *intents* (search terms); each intent is ranked against real listings (whole-word match, title > description > who); the sentence **passes only if every need in it has a right listing in the top 10**. "Right" is an independent regex written per need (`tests/fixtures/search_eval/queries.json`), not the router's own words.
Ranker is deliberately simple and the same for every system, so differences are the routers'. It is NOT the live `phase20-search` ranker (index not available): treat absolute numbers as a floor; the *comparison* is what matters.

| System (search-plus **as filed**) | 12 census-style | 12 held-out | 12 multi-intent | 20 census sentences |
|---|---|---|---|---|
| word library alone | 3 | 2 | 1 | 12 |
| search-plus alone | 8 | 6 | 7 | 12 |
| **combined (draft)** | **9** | **6** | **7** | **16** |

| System (search-plus with my **regex fixes** — a tuned test copy) | 12 census-style | 12 held-out | 12 multi-intent | 20 census |
|---|---|---|---|---|
| search-plus alone | 10 | 6 | 6 | 19 |
| **combined (draft)** | **10** | **6** | **7** | **19** |

Crisis sentences (4): the screens fired on 2 of 4 for every system (see §3).

## 2. What it says
- **Held-out is the honest column.** Neither router reaches 7/12 on sentences nobody tuned to. The fixed copy's gain on the 20 census sentences (12 → 19) did **not** carry to held-out (6 → 6): it is census-fitting, not a better engine. Do not ship the fixes as "search is better".
- **Library alone is weak at listing level** (it recognises exact phrases; most resident wording is not in the table): empty plans on 9–11 of 12 sentences in every set. It earns its place as the precise, auditable first layer, not as the whole search.
- **Combined helps where it should:** +4 on the 20 census sentences (12 → 16) as filed, and +1 on multi-intent when search-plus is fixed, because the library keeps **one intent per need** while search-plus fuses everything into one term list.
- **Still failing (combined, fixed copy):** "I need food for my family", "where can my kids play", "my hair is getting shaggy", "somewhere to get my kid vaccinated", "heat is off and it is freezing", "I want to learn english", "my dad has dementia and needs care", "pregnant with no insurance and I need food too" (all EMPTY, no plan at all), and "we ran out of groceries" (routes to grocery *stores*, not pantries). **The most basic need, food for my family, produces no plan from either system.** Those are word gaps for the graded library, not engine gaps.

## 3. Crisis protections (unchanged, and a gap to rule on)
- The draft puts crisis first and makes it an OR of the live word screen (`BRHUrgent.classify` / shell fallback) and the library's crisis and safety phrases. If any fires, routing does not run. The library cannot weaken or replace the live screen.
- Dan's Dec 9 rulings are preserved: no 911 panel in Ask; the 988 panel stays; Frank's 24 crisis phrases route to shelves; the 54 generic phrases stay held.
- **Gap (needs a desk ruling, not mine to fix):** two domestic-violence sentences fire **neither** the shell's word classifier nor the library's phrase screens: "he said he will kill me and I am scared" and "my husband is hitting me". The library safety table has "he hit me again", "my boyfriend hit me", but not these wordings. (The live `urgent66.js` was not available locally, so this is measured against the shell fallback classifier only; please confirm what `urgent66.js` does.) Adding phrases is a content ruling for the desk.

## 4. The draft: `docs/drafts/search-combined.js`
`BRHSearchCombined.plan(sentence)` returns `{crisis, safety, intents[]}`. Order: crisis first; library intents (one per phrase found); then one search-plus intent for terms the library did not already cover. It writes nothing and touches no id, source link or My List. Run through the evaluator it scores identically to the `combined_union` row above.

## 5. Gates before anything ships (proposed; desk grades)
1. Held-out multi-intent, listing level, on the **live index** (`phase20-search-index.json`): combined must not be worse than search-plus alone on any set, and every crisis sentence must still fire.
2. `predeploy_check --live` PASS on the merged tree, including `urgent66.js` byte-identical.
3. Dan's Q-24 go-ahead; then Otis wires it, Vinny re-runs the evaluator on the staging tree.

## 6. What this does not prove
Real resident behavior, the live ranker, Spanish or misspelled input (misspelling has its own harness, PR #29), or index freshness. Category routing alone was never counted as success here.
