# Mechanic's Report — Pipeline v2.2.5p-Dec6

**From:** Vinny (Lane 4, Repo & Script Mechanic) **To:** the desk (Deeds) **Date:** 2026-12-06
**Status: READY FOR REVIEW.** Nothing in any repo was touched (no access yet). Nothing was sent anywhere. No spending.

## 1. Return summary

- **What changed:** two files saved to this folder (this report and CLAUDE.md). No code was changed.
- **What I read:** all 13 pipeline files, every line, plus Deeds's note. All 13 parse clean (`node --check`).
- **What I tested:** 12 scratch scenarios in a throwaway folder, offline, on tiny made-up fixtures. 9 reproduced a defect. The other 3 confirmed expected behavior (the Dec 6 blank-listing patch, a small `5_report` run, bare-folder runs of `7_enrich` and `6_blind_spots`). Three further suspicions were cleared along the way (section 6).
- **What failed:** 22 findings in section 5: 5 high, 9 medium, 8 low. The high ones are F-01 to F-05.
- **What's left:** the regression suite (nothing to run it in until the GitHub App install lands), the desk rulings in section 8, and the fixes themselves, each on its own claude/ branch.

## 2. Counts reconcile

| Check | Result |
|---|---|
| Files in the folder before my deliverables | **15** = 13 pipeline files + `vinny-scripts-note.md` + my intro note |
| Files in the folder now | **17** (15 + this report + CLAUDE.md) |
| Pipeline files read | **13 of 13** (12 `.mjs` + `query_bridge.js`) |
| Bytes | Drive-reported sizes sum to **110,469**; the downloaded copies total **110,469**, and each file matches its own Drive size |
| Lines | **1,429** across the 13 files |
| `lib.mjs` consumers | 11 scripts import it. `0_intake` also copies it into a temp folder. `query_bridge.js` and `lib.mjs` itself make up the other 2 of the 13 |

**Discrepancies I'm naming:**
1. The charter puts "the HTML/CSS/JS bundles" in my lane. **None are in this set.** Only `query_bridge.js` is. I can't test the fences against the live bundles until they arrive.
2. The set has no `package.json`, no tests and no README.
3. The canonical set is labeled **v2.2.5p-Dec6**, but `7_enrich.mjs` cites **v2.2.6** (line 32). Needs a desk ruling (R-4).

**Files the scripts need that are not in the set:** `taxonomy.json` (3_extract, 4_verify, hard requirement), the three master CSVs (0, 1, 6, 7, 8), the Section 59 ledger CSV (8, 9), pile CSVs (0), `shared_phones.txt` (1, optional), `search_dictionary.json` and `pass1.json` (8, optional), `category_terms.json`, `plain_probes.json` and a situations CSV (6, optional). Outside the repo: the `pdftotext` binary (2_fetch), the optional `playwright` module (`--render`), and `ANTHROPIC_API_KEY` (3_extract `--mode api` only; fenced off, see F-17).

**Fingerprints (SHA-256, first 12), so the desk can confirm the repo gets exactly these copies:**

| File | Lines | Bytes | SHA-256 |
|---|---|---|---|
| 0_intake.mjs | 104 | 9,885 | 26be9a77d408 |
| 1_group.mjs | 152 | 10,226 | 4e026f00508e |
| 1b_tier.mjs | 45 | 4,204 | f284d19a5e31 |
| 2_fetch.mjs | 240 | 16,722 | cde3fa3a9019 |
| 3_extract.mjs | 93 | 7,146 | d451394d5baa |
| 4_verify.mjs | 112 | 10,070 | 198f2fe66f77 |
| 5_report.mjs | 39 | 3,166 | fa2d0552e398 |
| 6_blind_spots.mjs | 160 | 12,891 | e5320bdbf1e6 |
| 7_enrich.mjs | 94 | 8,996 | 1e481c043272 |
| 8_queue.mjs | 162 | 16,438 | c5292171a6e0 |
| 9_ledger.mjs | 29 | 2,587 | efa4d3d771ea |
| lib.mjs | 97 | 5,240 | 0a4cb3663fc1 |
| query_bridge.js | 102 | 2,898 | 1c192c84512f |

## 3. How the machinery fits together

```
masters (3 CSVs) ─► 1_group ─► data/orgs.json ─► 1b_tier (adds tier, rewrites the same file)
ledger.csv + masters + orgs.json ─► 8_queue ─► out/queue.json   (runs BEFORE 2_fetch)
orgs.json (+queue) ─► 2_fetch ─► data/pages/<org>.json
pages (+queue, taxonomy) ─► 3_extract ─► data/prompts/*.txt  OR  data/responses/*.json  OR  out/batch_requests.jsonl
pages + responses (+queue, taxonomy) ─► 4_verify ─► out/verified_services.json, verified_details.json,
                                                     situation_matches.csv, holds.csv, flags.csv, rejected.json
verified_* + pages ─► 5_report ─► out/coverage.csv, coverage.md
verified_* + situation_matches + masters ─► 7_enrich ─► out/enrichment_review.csv, ledger_updates.csv,
                                                        outside_candidates_review.csv   (never edits a master)
ledger.csv + ledger_updates.csv ─► 9_ledger ─► out/ledger_new.csv   (writes a NEW file; old one untouched)
Standalone: 0_intake (piles vs masters → out/intake_sorted.csv) · 6_blind_spots (search-findability audit)
Browser-side: query_bridge.js (not used by any pipeline script)
```

## 4. Script by script

| Script | What it does | Fed by | Feeds | Findings |
|---|---|---|---|---|
| **lib.mjs** | Shared helpers: CSV in/out, `stripHtml`, `normText`, `normalizeListing`, `pool`, the four HOLD reasons, social-URL test. | nothing | 11 scripts | F-07, F-08, F-19 |
| **0_intake.mjs** | Sorts crew piles against the masters into ALREADY IN MASTERS / NEW CANDIDATE / REPEAT / OUT OF AREA. Runs the real `1_group` in a temp folder. | masters, pile CSVs | `out/intake_sorted.csv` (desk triage) | F-09, F-10, F-22 |
| **1_group.mjs** | Groups listings into one record per organization. Phone never merges alone. Conflicting websites split and go to review. | masters, optional `shared_phones.txt` | `data/orgs.json`, `out/review_queue.csv`, `mega_domains.csv`, `merge_candidates.csv`, `auto_shared_phones.txt` | F-01, F-06, F-08, F-19 |
| **1b_tier.mjs** | Assigns priority tier 1/2/3 by keyword and rewrites `orgs.json` in place. | `orgs.json` | `orgs.json` (+ `tier`), `out/tier_sample.csv` | F-08, F-20 |
| **2_fetch.mjs** | Reads each org's own site: parallel, polite (1 request per site per second), robots check, sitemap, PDFs, conditional re-checks, per-org atomic checkpoint. | `orgs.json`, optional queue | `data/pages/<org>.json`, `data/fetch_done.jsonl` | F-01, F-11, F-15, F-16 |
| **3_extract.mjs** | Builds the extraction prompt per org (paste, API or batch mode). | orgs, pages, `taxonomy.json`, optional queue | `data/prompts/`, `data/responses/`, `out/batch_*` | F-04, F-17 |
| **4_verify.mjs** | The trust gate. Plain code. A service, situation or detail is CONFIRMED only if its quote appears word for word on the cited page. Writes holds (one of 4 reasons), flags, rejections. | orgs, pages, responses, taxonomy, queue | `out/verified_*`, `situation_matches.csv`, `holds.csv`, `flags.csv`, `rejected.json` | F-01, F-02, F-03, F-04, F-13, F-14 |
| **5_report.mjs** | Coverage metric: % of orgs read in the last N days, by county and tier. | orgs, pages, responses, `verified_services.json` | `out/coverage.csv`, `coverage.md` | none of its own (inherits F-01) |
| **6_blind_spots.mjs** | Which listings can the search NOT find? Inverted index, listing probes, plain-language probes, situation probes. | masters (+ optional sheets) | `out/blind_spots.csv`, `plain_language.csv`, `situations_audit.csv` | F-19 |
| **7_enrich.mjs** | Proposes description fixes (fill / add / correct) and ledger rows. Writes a review file only. | masters, verified outputs, pages | `out/enrichment_review.csv`, `ledger_updates.csv`, `outside_candidates_review.csv` | F-05, F-13, F-14, F-15, F-21 |
| **8_queue.mjs** | Turns open situations into a ranked fetch queue, with the regional dictionary spotting needs and local program names. | ledger, masters, `orgs.json`, optional engine and dictionary | `out/queue.json`, `queue_orgs.txt`, `queue_summary.txt`, `dict_names_not_in_masters.txt` | F-21 |
| **9_ledger.mjs** | Folds confirmed matches into a new ledger file and prints the reconcile line. | ledger, `ledger_updates.csv` | `out/ledger_new.csv` | F-08, F-18 |
| **query_bridge.js** | Browser-side slang-to-situation expansion plus a semantic boost for search. | listings array in the page | the live search UI | F-12 |

## 5. Findings register

**How I know:** TESTED = reproduced offline in a scratch folder. READ = from reading the code only, not run.

### HIGH

**F-01 — Social-only orgs become `no_site`, against the Source-Website Rule.** TESTED.
`1_group.mjs:26,133` drops generic domains (Facebook, Instagram), so an org whose only site is a Facebook page gets `website: ""`. `2_fetch.mjs:141` then writes `no_site`. The branch that writes `needs_person` (`2_fetch.mjs:142`) can never fire for grouped orgs. `4_verify.mjs:40-42` then holds it as "no website on record — published phone is the fallback route". The file's own header says "never `no_site`". Repro: a master with one Facebook-only listing → `data/pages/<org>.json` has `"status": "no_site"`.
*Fix:* carry the social URL through `orgs.json` (for example a `social_url` field) and have `2_fetch` use it. A small schema addition, so it needs R-1.

**F-02 — A fax number can be CONFIRMED as the phone.** TESTED.
The fax guard (`4_verify.mjs:87-89`) finds the value inside the quote by its first 12 characters as formatted. If the value is `(607) 555-1234` and the quote says `Fax: 607-555-1234`, the formats differ, the search fails, the "text before it" comes back empty, and the guard is skipped. The number passed into `verified_details.json` with the fax quote as its evidence. `7_enrich` would then propose it as a phone fill or correction.
*Fix:* locate the number in the quote by digits, not by formatted text, and test the words before it.

**F-03 — One malformed reply kills the entire verify run.** TESTED.
A reply that parses to `null` (or has a non-array `services`, `situations` or `conflicts`) throws a TypeError at `4_verify.mjs:60`. The outputs are written only at the end (`:103+`), so nothing at all is written, not even for the good orgs.
*Fix:* validate the shape per org. A bad reply becomes a `response_not_valid_json` rejection plus a hold, like the other bad replies.

**F-04 — A truncated or invalid reply is never retried.** TESTED.
`4_verify.mjs:48` tells the operator "re-run 3_extract for this org". But `3_extract.mjs:76,84` skips every org that already has a response file. A reply cut off by `max_tokens: 3000` (`:61`) stays broken forever unless someone deletes the file by hand. `callAPI` never checks `stop_reason` (`:63`), so truncation goes unnoticed. Repro: a truncated reply file + `--mode batch` → 0 requests written, the org stays held as "Source not read".
*Fix:* 3_extract should re-queue orgs whose saved reply doesn't parse, and flag `stop_reason: max_tokens`.

**F-05 — The fences are procedure, not code.** READ.
Nothing in the scripts protects the listing IDs, source links, Quick Exit, 988/911/741741 or `brh_mylist`. The good news: `7_enrich.mjs:26` limits fields to hours/phone/address/email/who, never `website`, and writes review files only, so no script edits a master. But `:47-55` can propose a `correct` for the phone, hours or address of a crisis listing.
*Fix:* a protected-ID list that `7_enrich` refuses to touch, with a regression test. I need the actual protected IDs (R-5).

### MEDIUM

**F-06 — `org_id` is not stable.** TESTED. `1_group.mjs:130-132` builds it from the *shortest listing name* plus the county. Adding a listing with the same base name and a shorter title renamed `helping-hands-pantry-binghamton-broome` to `helping-hands-pantry-broome`. Saved pages, responses and queue entries keyed by the old id are orphaned, and `5_report` shows them as NOT_ATTEMPTED. The collision suffix (`-2`) also depends on input order. The org_id is a pipeline key, not a resource ID, but it breaks "finished work is not re-gated".

**F-07 — `stripHtml` leaves common entities undecoded.** TESTED. `&ndash;`, `&mdash;`, `&hellip;` and hex entities like `&#x27;` survive (`lib.mjs:45-47`). The model quotes "9am – 5pm" or "don't"; the page text holds `&ndash;` or `&#x27;`; `4_verify` rejects a true quote. This fails in the safe direction (false rejections) but undercounts coverage, and hours with en dashes are common.

**F-08 — Crashes on a fresh checkout, and non-atomic writes.** TESTED. `1_group.mjs:140` writes `data/orgs.json` without creating `data/`. `9_ledger.mjs:27` writes without creating `out/`. Cloud routines start fresh, so this bites on day one. Separately, `lib.writeJSON` (`lib.mjs:51`) is not atomic, and `1b_tier.mjs:36` rewrites the file every other step depends on. `2_fetch` already has an `atomicWrite` helper.

**F-09 — `0_intake` breaks if its own path has a space or non-ASCII character.** TESTED. `0_intake.mjs:22` uses `new URL(import.meta.url).pathname`, which URL-encodes (`script%20dir`) and, on Windows, yields `/C:/…`. The copy at `:50` fails with ENOENT. Use `fileURLToPath`.

**F-10 — `0_intake` doesn't use exactly the pipeline's grouping rules.** TESTED. (a) The temp run doesn't copy `shared_phones.txt`, so the switchboard stoplist is missing (`:50`) while the header claims "the SAME grouping rules". (b) A master with no `id` column makes everything look new: the row came back NEW CANDIDATE with a blank id list ("…already held:  — enrichment candidate") instead of ALREADY IN MASTERS (`:58` vs `1_group.mjs:137`). It should fail loudly.

**F-11 — Politeness is thinner than advertised.** READ. `2_fetch.mjs:88-97` honors only a blanket `Disallow: /` under `User-agent: *`. Path-level rules and `Crawl-delay` are ignored. The homepage is fetched *before* the robots check (`:148-152`). For orgs we depend on, this is a reputation risk.

**F-12 — `query_bridge.js` matching is loose, and it ships to the live site.** TESTED. `haystack.includes(term)` (`:72`) is substring matching. A query of "i need a ride" hit every listing through "i" and "a"; "aa" matched "Isaac House". Tokens keep their punctuation (`"hungry?"` expands to nothing, `:25`). Only three situation IDs are mapped (S0001 to S0003). I can't tell whether they match the Section 59 ledger's id scheme (R-6). Any change needs the desk and Dan before it goes near production.

**F-13 — `verified_on` is stamped in UTC.** TESTED. `4_verify.mjs:20` and `7_enrich.mjs:23` use `toISOString().slice(0,10)`. At 21:5x ET on 12-06 the scripts stamp 2026-12-07. After 7 pm Eastern, the record is a day ahead.

**F-14 — The "outside candidates" path can't fire.** TESTED (verify side) + READ (enrich side). `4_verify.mjs:74` now rejects a situation "yes" for an org with no listing ids ("blank listing IDs"). `7_enrich.mjs:68-70` builds `outside_candidates_review.csv` only from MATCHED rows *with* blank listing ids. Those rows no longer exist, so the file is always header-only. And `1_group` never produces an org with empty `listing_ids`. Was this intended when the Dec 6 desk patch landed? (R-3)

### LOW

**F-15 — Stale or mixed labels.** `2_fetch.mjs:29` user agent says `coverage-check/0.3` and points at `broome-resources-hub.pages.dev`; the charter names resourcehubs.org. `9_ledger.mjs:24` writes the basis as "pipeline v2.2". The headers cite v2.1, v2.2, v2.2.3, v2.2.4, v2.2.5, v2.2.5p and v2.2.6. Desk decides the real label and contact URL (R-4).

**F-16 — Environment dependencies.** `pdftotext` (a system binary) and `playwright` (optional, only for `--render`) aren't installable under "no new dependencies". PDFs record `pdftotext_not_installed` per org, which is honest, but a run summary should count it.

**F-17 — FENCE: `3_extract --mode api` calls the paid Anthropic API** (`3_extract.mjs:56-68`). It must never run in a routine. `--mode prompts` and `--mode batch` only write files and are safe. Written into CLAUDE.md.

**F-18 — `9_ledger` quirks.** TESTED. The reconcile line knows 3 states, so a ledger with another state (e.g. OUT OF AREA) prints "✗ DOES NOT ADD UP". The positional filter (`:8`) drops any argument equal to the `--out` value, so `--out ledger.csv` prints usage (accidentally protective, but misleading).

**F-19 — Edge-case crashes.** TESTED/READ. `parseCSV('')` throws (`lib.mjs:20`). `6_blind_spots.mjs:140` crashes on zero rows, and `:128` on a missing `category_terms.json`. In `1_group.mjs:16` and `6_blind_spots.mjs:11`, a file listed straight after a boolean flag gets eaten as that flag's value.

**F-20 — `1b_tier` sample isn't random.** READ. The sort key (`:41`) depends only on the org_id length and first letter, so ties fall back to file order. The tier regex has loose words (`aids`, `pride`, `abuse`, `snap`, `sti`, `std`) and a stray `trans@\w+` (`:21`). Tiers only order the work; they don't publish anything.

**F-21 — Hard-coded ID prefixes.** READ. `(?:P|JE|TI)` in `8_queue.mjs:118,122,123`, the `JE-10\d{3}` special case at `:51`, and the prefix-to-county fallback in `7_enrich.mjs:76`. A fourth prefix or a renumbering is silently dropped.

**F-22 — `0_intake` pile keys can collide.** READ. Pile rows are keyed `PILE:<id>` (`:45`). Two piles reusing the same id share a key. My test classified both rows correctly because the website match caught them, so this is latent, not proven.

## 6. Suspected, tested, NOT a defect

- **BOM in a CSV header:** handled (`trim()` strips it).
- **CRLF and quoted newlines in CSV:** parse correctly.
- **Cross-pile id collision in 0_intake:** classified correctly in my test (see F-22).

**Disclosure:** my `2_fetch` scratch test included one made-up org with a website (`realorg.org`), which may be a real domain. The sandbox's DNS refused the lookup, so no request left the sandbox, and the resulting `dead_site` is a sandbox artifact, not a finding. Future tests use only `localhost` or `.invalid` hosts.

## 7. What a regression suite should test first

Built with `node:test` only (`node --test`), no dependencies, fixtures committed in `tests/fixtures/`.

**P0 — gate and grouping (wrong data here reaches residents):**
1. `4_verify`: quote must be on the cited page; fax and PO box guards (**F-02**); malformed replies (`null`, array, truncated, non-JSON) cost one org, not the run (**F-03**); blank listing IDs; situation-not-asked; exactly four hold reasons; flags only on own-source conflicts.
2. `1_group`: phone never merges alone; shared switchboard; mega-domain; conflicting domains split; social-only keeps its URL (**F-01**); runs on an empty checkout (**F-08**); a golden `org_id` snapshot from real masters (**F-06**).
3. **Fence tests (F-05):** no pipeline output ever contains a `website`/source change, or a change to a protected listing ID, the Quick Exit, 988/911/741741 or `brh_mylist`.

**P1 — helpers and plumbing:**
4. `lib`: `parseCSV` (empty, BOM, CRLF, quoted newlines), `stripHtml` entity table (**F-07**), `normText`, `digits`, `domainOf`, `normalizeListing`.
5. `0_intake`: the four states, a path with spaces (**F-09**), a master without ids fails loudly (**F-10**).
6. `2_fetch` against a local `http.createServer` on localhost (never the network): robots, 304 re-check, shared homepage, pacing, every status in the taxonomy.
7. `3_extract`: prompt-builder snapshot; an invalid reply is re-queued (**F-04**).

**P2 — reporting and ranking:** `8_queue` determinism, `9_ledger` reconcile and fresh-dir, `5_report` counts, `6_blind_spots` on a small fixture, `query_bridge` unit tests (**F-12**), date stamps (**F-13**).

## 8. Rulings I need from the desk (I won't guess these)

- **R-1:** F-01. OK to carry a `social_url` through `orgs.json` so social-only orgs become `needs_person`?
- **R-2:** F-13. Which timezone for `verified_on`? I'd propose America/New_York.
- **R-3:** F-14. Is the outside-candidates path still wanted after the Dec 6 patch, or retired?
- **R-4:** F-15. What is the real version label (v2.2.5p vs the v2.2.6 in `7_enrich`), and what user agent and contact URL should `2_fetch` send?
- **R-5:** F-05. The list of protected listing IDs and where the Quick Exit, crisis resources and `brh_mylist` live in the bundles.
- **R-6:** F-12. Do S0001 to S0003 in `query_bridge.js` match the Section 59 ledger ids?

## 9. Not tested

`2_fetch` live crawling (network fence), `3_extract --mode api` (paid, fenced), `8_queue` (needs the dictionary and ledger), `1b_tier` tiering quality, and `7_enrich`'s fill/add/correct logic beyond a bare-folder run. The findings in those files come from reading only and are marked READ above.

---

## Addendum A — real-data checks, 2026-12-06 late (v2 of this report)

Inputs now in hand: three master CSVs, a 200-row sample of ledger v11, the rulings, the version settlement, the crew rulebook. NOT in hand: hub-broome-code-bundle-dec6.zip (24.8 MB, over the Drive connector's 10 MB download cap; not retrievable by me). Everything below ran on scratch copies only; no master, repo or live file was touched.

**Counts reconcile.** Masters: Broome 23,053 + Tioga 3,758 + Jefferson 9,505 = 36,316, matching the rulebook. No blank ids, no duplicate ids, no cross-county id collisions, 0 ragged CSV rows. `1_group` on the real masters: 36,316 listings -> 33,838 orgs (Broome 21,119 + Tioga 3,595 + Jefferson 9,124 = 33,838). `orgs.json` holds 36,316 listing ids, 36,316 unique. Side outputs: 2,091 auto-detected shared phones, 524 mega domains, 93 review-queue rows, 2,326 merge suggestions. Ran in about 1 second.

**F-01 quantified (HIGH, unchanged).** 276 master listings carry a Facebook/Instagram address as their website. They fall into 256 orgs whose `website` is empty in `orgs.json`. Those 256 orgs are the population that becomes `no_site` instead of `needs_person` until R-1 (`social_url`) lands. Ruling R-1 is YES; fix goes on a branch.

**F-23 (MEDIUM, new): listing ids with letters are invisible to 8_queue.** 74 master listing ids do not match `(?:P|JE|TI)-\d+`: 71 `TI-K###`, `TI-DSS`, `JE-AER`, `JE-FRC`. `8_queue.mjs` lines 118, 122 and 123 use that exact pattern to read ledger `listings` and `evidence` cells, so any ledger row citing one of those ids drops it silently from `confirmedIds`, `crew` and `ev`. Latent in the sample: 0 of 200 rows cite any of the 74. Checked by pattern count on real ids; I did NOT run 8_queue end to end (it needs the engine files). Fix: widen the pattern to `(?:P|JE|TI)-[A-Z0-9]+`, plus a test with a `TI-K055` row. `7_enrich` and `1_group` handle these ids fine.

**F-24 (question for the desk, not a defect call): ledger v11 has columns 8_queue never reads.** The sample header has 21 columns, including `desk_listings`, `desk_listing_count`, `desk_evidence`, `hunt_*`, `v11_governing_tier`, `v11_status`. `8_queue` reads only `state`, `listings`, `evidence`, `situation`, `county`, `id`. In the sample, all 158 STILL OPEN rows have `desk_listings`, but only 3 have `listings` and 146 have `evidence`. So the Dec 6 desk mapping candidates do not feed the queue today. I am not deciding whether they should. Needs a desk ruling (R-7 below).

**Ledger shape facts.** The sample is 100 situation ids (S0001-S0100) x 2 counties (Broome 100, Jefferson 100) = 200 rows. Every situation id repeats once per county, so any code keyed on `ID` alone collides. `8_queue` keys on `county|id`, good. `9_ledger` NOT checked for this. States in sample: STILL OPEN 158, MATCHED 36, NEW CANDIDATE 6. All 1,520 listing ids the sample cites exist in the masters. `parseCSV` lower-cases headers, so `ID` reads as `id` (verified).

**Other real-data facts (for the test fixtures).** Phone formats in masters: `+1##########` 6,524; `(###) ###-####` 7,008; blank 9,274; other formats 13,510 (mostly `###-###-####`, plus `(Main)` suffixes, `;`-joined pairs, bare 10 digits, `1-8xx`). 433 Jefferson ids match `JE-10\d{3}` (the `isTemplate` rule at 8_queue:51). Websites present: Broome 13,972, Tioga 2,301, Jefferson 5,815.

**Rulings folded in (desk, Dec 6):** R-1 yes (`social_url`, additive). R-2 America/New_York. R-3 outside-candidates path stays; propose the mechanism fix. R-4 label `v2.2.5p`; UA `BroomeResourcesHub coverage-check v2.2.5p (+https://broome.resourcehubs.org)`. R-5 protected set (CLAUDE.md section 5b). R-6 yes. Findings F-15 (stale labels) and F-14 (unreachable path) are now authorized work, not questions.

**Open for the desk:**
- R-7: should `8_queue` read the ledger's `desk_listings` / `desk_evidence` columns, or are they deliberately outside the engine?
- R-8: R-5(2) says pipeline output never writes `id` or `website`/source on "any row." `orgs.json` carries an org-level `website` derived from listings. My reading: the rule covers master rows and review/proposal files, not the derived `orgs.json`. Confirm or correct.
- R-9: the bundle. See the return.


---

## Addendum B — fence guard findings (2026-12-06, branch `claude/2026-12-06-fence-guard`)

**F-01 re-sized (correction).** Addendum A said 256 orgs. That was Facebook/Instagram only. With the fence guard in warn mode on the real masters, `1_group` blanks `website` for **598** orgs (Broome 384, Jefferson 161, Tioga 53): facebook.com 201, yellowpages.com 69, instagram.com 42, linktr.ee 37, sites.google.com 31, m.facebook.com 10, and a tail. See Q-10 for the ruling needed.

**F-25 (LOW, new): `9_ledger` drops a positional argument equal to the `--out` value** (the `pos` filter compares every argument to `arg('out')`), so `9_ledger.mjs ledger.csv --out ledger.csv` prints usage and runs nothing. Harmless; the fence guard separately refuses to overwrite an input ledger.

**Also checked:** `9_ledger` still stamps `basis` as "pipeline v2.2" (R-4 wants "pipeline v2.2.5p"); R-4 relabel pending.


## Addendum C: rulings round 2 implemented (2026-12-07, branch `claude/2026-12-07-fence-enforce`)

Real masters now: 36,316 listings -> 33,838 orgs, every id once, **0 fence violations**. `website` is an exact master copy for every org. Host classes of the 33,838: own 19,467 · no website 13,774 · social 256 · org-controlled generic 188 · directory 121 · other generic 32. `2_fetch` now sends directory-only orgs to `no_site` (phone-fallback, never an own source), unknown generics and social pages to `needs_person`, and reads org-controlled generic pages only when they show the org's name or a record phone (otherwise `needs_person`). F-01 is closed by this plus R-1.
