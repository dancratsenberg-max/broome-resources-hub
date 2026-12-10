# Search evaluator v2: journeys, eligibility, related needs, exclusions, honest fallback

Branch `claude/2026-12-09-search-eval-journeys` (draft PR, based on the search-eval branch). Corpus: Dec 9 Broome master, 23,854 listings, read in place and not committed.
Spec: `tests/fixtures/search_eval/spec_v2.json` (8 journeys / 25 turns, 10 eligibility, 6 unserved-need, 4 exclusion-guarded, 6 crisis). Run:
`node tools/search_eval.mjs --corpus <master.csv> --spec tests/fixtures/search_eval/spec_v2.json --plans <plans.json> [--json out/x.json]`

Scores are kept SEPARATE and never blended: primary-need matching, eligibility, related recommendations, ranking (mean reciprocal rank, precision at 3), exclusions (wrong-kind listings in the top 5), honest fallback, crisis handling, whole journeys.
Crisis is graded against the DEPLOYED `urgent66.js` `kind()` logic (fixture on the crisis-gate PR), not the shell fallback.

## Results (search-plus as filed vs with my regex fixes; 39 scored sentences)

| Score | library | search-plus (filed) | combined (filed) | search-plus (fixed) | combined (fixed) |
|---|---|---|---|---|---|
| Primary need | 2/39 | 20/39 | 22/39 | 21/39 | 23/39 |
| Eligibility | 1/10 | 4/10 | 5/10 | 4/10 | 5/10 |
| Related | 0/3 | 1/3 | 1/3 | 1/3 | 1/3 |
| Ranking MRR / P@3 | .04/.03 | .51/.47 | .55/.50 | .54/.50 | .58/.53 |
| Exclusion hits | 0 | 0 | 0 | 0 | 0 |
| Honest fallback | 6/6 | 3/6 | 3/6 | 3/6 | 3/6 |
| Crisis (deployed gate) | 3/6 | 3/6 | 3/6 | 3/6 | 3/6 |
| Whole journeys | 0/8 | 1/8 | 1/8 | 1/8 | 1/8 |

## What this does and does not show
- Combined beats search-plus alone by +2 primary, +1 eligibility and about +.04 MRR on this set. That is small, on 39 sentences, and I wrote the sentences, so it is not proof of superiority. Per Johnny's rule, it is NOT claimed superior. Needs a larger set written by someone else (desk or real query logs).
- The word library alone is almost useless on whole sentences (2/39). Its value is the crisis and safety word lists, not ranking.
- 15 of 39 sentences produce an empty plan in combined: the system does not recognise the need at all. Eligibility failures are mostly these (70 and housing, income and food, veteran with no insurance, accessible gyms).
- Honest fallback is the real weakness: search-plus returns confident title-level matches for "rent a yacht in the Pacific", "best sushi in Tokyo", "how do I get to the moon". The library says nothing, which is honest but unhelpful.
- Only 1 of 8 journeys passes every turn (job loss / bills / coats). Related-need sample is only 3 sentences, too small to read.
- Crisis 3/6 is the deployed gate's real result on the six test sentences; the fix proposal is on the crisis-gate PR.
- Exclusion guards found 0 wrong-kind hits (5 guarded sentences), so the animal-shelter risk did not show up here; the test exists to catch it if it does.

Not run: Tioga and Jefferson corpora, the live phase20 index, or a ranker trained by anyone but me. Spec answers are my regexes for "right listing", not desk grading.

## Electrician case (Dan's trades rulings, RULINGS-LEDGER, "Trades: same search parameters, BASIC INFO ONLY" and "lean capture for direct trades")
Source: Dan, rulings ledger entries of the ~11:58 AM sitting and the ~11:30 PM sitting: plumbers, electricians, mechanics, dentists are found by their plain name through the same search; their listings carry basic info only (name, trade, town, phone/address, link). So the test is: a resident types the plain trade word and gets the right trade WITH a phone number. Spec: `tests/fixtures/search_eval/spec_trades.json` (12 direct-name searches, 2 short journeys, 5 turns). Scored separately as `trades`.

| System | trades (direct name + phone) | MRR | whole journeys |
|---|---|---|---|
| library alone | 3/17 | .18 | 0/2 |
| search-plus (filed) | 4/17 | .24 | 0/2 |
| combined (filed) | 7/17 | .41 | 0/2 |
| search-plus (my fixes) | 6/17 | .35 | 0/2 |
| combined (my fixes) | 9/17 | .53 | 0/2 |

Passes: electrician, mechanic, dentist ("I need an electrician", "dentist near me" too). Fails: plumber, roofer, HVAC, locksmith, "someone to look at my roof".
**These are not data gaps.** The Dec 9 Broome master holds 120 plumbing listings (105 with a phone), 132 roofing (120), 151 heating/HVAC (139), 12 locksmith (12). The evaluator matches whole words, and the plans say "plumber"/"roofer" while listings say "plumbing"/"roofing". Whether the live ranker stems is unknown (the phase20 index is not available, D-3), so this shows a vocabulary gap in the plan terms, not a measured live failure. Fix for Otis: map plumber->plumbing, roofer->roofing, HVAC->heating/furnace, locksmith->locksmith, and re-run.

## Resource Intelligence
Johnny says the design was filed today by Deeds/Frank. I searched Drive (titles, full text, today's filings), Notion and past chats and could not locate it. No journey was invented; the evaluator already accepts any journey in the spec format, so adding it is a spec file, not code. See `docs/RESTART_CHECKPOINT.md` for the ask.
