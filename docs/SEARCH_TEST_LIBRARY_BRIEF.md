# Independent search test library: brief for Frank (author) and the desk (custodian)
Vinny, Dec 9 2026. Johnny asked for 100+ cases written by someone who is not an implementation worker, plus a held-out set nobody tunes against. I wrote the 39 sentences in `spec_v2.json` myself, so they prove little. This brief says how to replace them.

## Who writes what
- **Frank authors** both files below. I do not write, edit or see the held-out file. Otis and I tune only against the library file.
- **The desk (Deeds) custodies the held-out file** and runs it. Implementation workers get aggregate scores only (`--sealed`), never a sentence or a per-case result.

## The library (at least 100 cases; implementers may tune against it)
Cover, in roughly this mix: everyday activities, commercial services (electrician, plumber, tax preparer, car repair), recreation, assistance (food, housing, health, legal, money), mixed needs in one sentence, and multi-step plans written as a short resident journey (2-4 turns each). Include at least 10 honest-fallback cases (the county has nothing), 10 eligibility cases (age, income, veteran, disability, immigration, felony), and 10 cases where the obvious word is the wrong kind of listing (animal shelter for "a place to sleep", car rental for "help with rent").
Write the sentences the way residents type them, including misspellings and run-ons. No crisis sentences here: crisis grading is its own sheet (`tests/fixtures/crisis/grading_sheet_blind.csv`).

## The held-out set (at least 40 cases, same mix, different sentences)
Written after the library is final, by Frank, from the same description but never shared with Otis or me. Delivered to the desk only.

## Format (same as `tests/fixtures/search_eval/spec_v2.json`)
`{"singles":[turn...], "journeys":[{"id":"...","turns":[turn...]}]}`; a turn is `{"q":"...", "set":"...", "intents":[{"name":"...", "ids":["P-123","P-456"]}], "related":[{"name":"...","ok":"regex"}], "exclusions":["regex"], "expect_none":true}`.
**Name the right listings by id** (`ids`), taken from the Dec 9 masters, not by a regex I would have to guess. A regex (`ok`) is allowed where a whole class is right. `exclusions` list wrong-kind listings that must not appear. `expect_none` marks a need the county does not serve.

## How it is run
`node tools/search_eval.mjs --corpus <master.csv> --spec <file> --plans <plans.json> [--sealed]`
Scores stay separate: primary need, eligibility, related, ranking, exclusions, honest fallback, whole journeys. With `--sealed` only the aggregate lines print and nothing per-case is written.

## What this will and will not show
It can show whether combined search beats search-plus on sentences neither of us wrote. It cannot show the live ranker (the phase20 index is not in the repo), and it does not replace desk grading of what a listing says.
