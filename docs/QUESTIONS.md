# QUESTIONS — open questions for the desk (one list, batched; Vinny hands it over once a day)

Format: Q-n, asked date, the choice, what I assumed meanwhile. Answers move to `docs/RULINGS.md`; this file only holds what is open.

## Open

**Q-1 (Dec 6) Fence by pattern, not by file.** R-5(3) says Quick Exit and the crisis numbers live ONLY in the `index.html` homepage block. In the Dec 6 bundle, `741741` also appears in `phase20-search.js`, `phase20-search-index.json`, `urgent66.js` (a regex) and the Crisis Text Line listing (P-765) in the listings data; Quick Exit text is on at least 10 pages. *Assumed:* the fence test protects by pattern across the whole tree. Confirm.

**Q-2 (Dec 6) Who owns `brh_mylist`?** `mylist-store.js` declares `PRIMARY_KEY='brh_mylist'` and calls `setItem` on it. R-5 names `assets/my-list-drawer.js`, `apps/my-list/` and `restore69.js`. 14 files mention the key. *Assumed:* all of them are hands-off; the fence test lists them as read-only.

**Q-3 (Dec 6) Malformed master website.** P-25676 in the Broome master has `http:\\www.judgerc.org` (backslashes). The bundle has `https://www.judgerc.org`. Website is a protected field (R-5, R-8), so I will not touch either side. Desk or Dan to rule; this is master data, not a pipeline defect.

**Q-4 (Dec 6) Leaked flag text in master titles.** 8 Broome master titles end in "— PHONE CONFLICT PRE..." or "— LOCATION CONFLICT P..." (for example P-1565, P-1688, P-1745, P-1746). The bundle strips it. Master data, not mine; flagging.

**Q-5 (Dec 6) R-8 against F-01.** `1_group` blanks `website` in `orgs.json` for Facebook/Instagram-only orgs (F-01). Under R-8 that is a fence violation. *Assumed:* the fix keeps `website` exactly as the master has it and adds `social_url` (R-1). Confirm.

**Q-6 (Dec 6) README counts are stale.** `README.md` says masters of record are 37,192 (Broome 23,672 / Tioga 3,865 / Jefferson 9,655). The crew rulebook and the masters I was given say 36,316 (23,053 / 3,758 / 9,505). The README itself says never grade against a number copied into the repo. *Assumed:* 36,316. Who updates the README, and to what?

**Q-7 (Dec 6) README names files the repo does not have.** It describes `.github/workflows/site-watcher.yml`, `watcher.db` and `watcher/reports/`. At the time I cloned (commit 61a6c65) none is in the tree. Not my lane; flagging in case something did not get pushed.

**Q-8 (Dec 6) Where do the site source and bundle live?** README says the repo exists so "the site source and its automation live in one versioned place", but only the watcher is here. I have not added the bundle. *Assumed:* the bundle is test input only and stays out of the repo (fixtures only), until told otherwise.

**Q-9 (Dec 6) Layout.** I put the pipeline under `pipeline/` and left `watcher/` alone. `CLAUDE.md` is at the repo root. Say if you want a different layout.

**Q-10 (Dec 6) Which "generic" domains count as the org's own source?** The fence guard (warn mode) found **598** orgs on the real masters whose `website` `1_group` blanks, not the 256 I reported in the mechanic report (256 was Facebook/Instagram only). By domain: facebook.com 201, yellowpages.com 69, instagram.com 42, linktr.ee 37, sites.google.com 31, m.facebook.com 10, plus a long tail. By county: Broome 384, Jefferson 161, Tioga 53. `yellowpages.com` is a directory, not the org's own page. `linktr.ee` and `sites.google.com` can be the org's own page. R-1 covers social-only orgs; it does not say what to do for the rest. *Assumed:* the F-01 fix carries `social_url` for Facebook/Instagram only and leaves the other generics as they are today, until ruled.

**Q-11 (Dec 6) [FIXED in F-18 branch, Dec 7] `9_ledger` dropped-argument quirk.** `9_ledger` filters out any positional argument equal to the `--out` value, so `node 9_ledger.mjs ledger.csv --out ledger.csv` prints the usage message instead of running. Harmless, and the new fence guard still blocks `./ledger.csv`. Fix it in the F-18 batch? *Assumed:* yes, later, low priority.

**Q-12 (Dec 6) Flip `1_group` fence to enforce?** R-1 is done (`social_url`, 256 social-only orgs now `needs_person`). The R-8 check still flags **598** orgs because `website` stays blank for generic domains, so enforce mode would stop `1_group` on the real masters. Flipping needs a ruling on Q-5 and Q-10. *Assumed:* stays in warn mode.

**Q-13 (Dec 6) R-3 mechanism fix, for grading.** Proposed: `4_verify` still rejects a blank-ID "yes" as `blank listing IDs` (patch kept) and now ALSO writes it to `out/outside_candidates.csv` as `NEW CANDIDATE`; `7_enrich` reads that file into `outside_candidates_review.csv`. The old derivation from blank-ID MATCHED rows stays only as a fallback. Open: does the desk want `9_ledger` to count these rows in its reconcile line (today it only counts rows already in the ledger)? *Assumed:* no, review-only.

**Q-14 (Dec 6) Bundle protected-set inventory (adds to Q-1/Q-2).** Pattern scan of the Dec 6 bundle (read-only): "Quick Exit" appears in **1,007** files (the listing pages carry it too), 988 in 37, 911 in 28, 741741 in 5, `brh_mylist` in 14 (the BRHMyList files, `restore69.js`, `mylist-store.js`, plus `backup56.js`, `dashboard49.js`, `workspace18.js`, `workspace50.js`, `planner39.js`, `phase20-search.js`, `assets/volunteer318.js`, `assets/events-calendar.js`, `assets/situations-matcher.js`, `assets/brh-pass2-workspace.js`, `apps/my-list/help-finder.html`). R-5 item 3 names far fewer. *Assumed:* fence by pattern across the whole tree; `tests/fixtures/bundle_protected_baseline.json` records the 1,029 files and their hashes and only the desk regenerates it.

**ANSWERED Dec 7 (details in docs/RULINGS.md, second round):** Q-1, Q-2, Q-14 (protected set fenced by pattern); Q-5, Q-12 (enforce the fence); Q-10 (control decides). Implemented on branch `claude/2026-12-07-fence-enforce`. Still open: Q-3, Q-4, Q-6, Q-7, Q-8, Q-9, Q-11, Q-13.

**Q-15 (Dec 7) Org-controlled generic pages: is name-or-phone enough?** I implemented "identifiably theirs" as: the page text shows the org's name (or a listing name) OR a phone from its record. The ruling also names "address matching" and "linked from the org's other channels"; I did not implement those two. A page that fails the check goes to `needs_person`, never silently accepted or dropped. *Assumed:* name-or-phone is the floor; desk widens if wanted.

**Q-16 (Dec 7) Which hosts are directories?** Directory (phone-fallback only): yellowpages, yelp, bbb, manta, mapquest, chamberofcommerce, tripadvisor, 211.org, findhelp, nextdoor, opentable, doordash, grubhub, zillow, indeed, glassdoor, patch. Org-controlled generic: linktr.ee, sites.google.com, wixsite, weebly, linkedin, twitter/x, youtube, eventbrite. Any other generic host (bit.ly, google.com, amazon, etsy, ebay...) goes to `needs_person`. *Assumed:* these lists; the desk edits `DIRECTORY` / `ORG_GENERIC` in `lib.mjs`.

**Q-17 (Dec 7) F-06: how should `org_id` become stable?** `org_id` is built from the shortest listing name plus county, so adding a listing with a shorter title renames the org and orphans its saved pages, responses and queue entries. A fix changes every org_id once (a migration). Options: (a) key on the smallest master listing id of the org (stable, since ids are permanent); (b) keep the slug but freeze it in a committed id map. *Assumed:* nothing built until ruled; I recommend (a) with a one-time old-to-new map file.

**Q-18 (Dec 7) F-11 politeness [BUILT on branch claude/2026-12-07-politeness, localhost-tested, for the desk to grade; no real fetch].** Honoring path-level `Disallow` rules, `Crawl-delay`, and checking robots BEFORE the homepage fetch changes what real runs do. It touches `2_fetch` only and is blocked by the real-fetch HOLD anyway. *Built as:* robots.txt is read before any page; path-level Allow/Disallow (longest match, Allow wins ties, `*` and `$`); a group naming us beats `*`; Crawl-delay honored; a site asking for more than 10 s is left alone as `blocked_by_robots` (cap is my assumption). Any real fetch stays on HOLD.

**Q-19 (Dec 7) What are the `GF-###` ids in the ledger?** The F-21 warning found 8 ids with an unknown prefix in the real `ledger_sample_v11.csv` (GF-168, GF-373, GF-552, GF-660, GF-661, ...). They match no master listing id (no `GF-` id exists in any of the three masters) and were being silently ignored by `8_queue` before. I did NOT add a prefix or map them to a county. Are they another source's ids (a worker's pile)? Should they be ignored, or routed somewhere? *Assumed:* ignored with a warning until ruled.

**Q-20 (Dec 7) F-20 tier words.** The tier-1 pattern in `1b_tier` has loose words (`aids`, `pride`, `abuse`, `snap`, `sti`, `std`) and a pattern `trans@\w+` that can never match as written (a literal `@`; probably meant `trans\w*`). Changing them moves orgs between tiers and so changes the work order, which is a judgment, not a mechanic's call. I fixed only the sample (F-20, deterministic hash of the whole org_id). *Assumed:* tier words stay as they are until the desk rules.

**Q-21 (Dec 7) [ANSWERED Dec 7 by the desk: real markers]** Detectors recalibrated to the desk's regression-manifest signatures; My Town minimum is now 18. Details in `docs/MERGE_RUNBOOK.md`.

**Q-22 (Dec 7) Feature check: where each marker must sit, and two scope calls.** The markers are the desk's; these are my readings where the list did not say. (1) "Homepage" = `index.html` for crisis strip, Quick Exit, Help Right Now and `mailto:`; every other string is searched across the whole tree, so a string can be satisfied by an unrelated file (the output names the file). (2) Strings are matched exactly and case-sensitively, as written. (3) The My Town one-pagers are counted as files named `my-town/<name>.html` or `my-town-<name>.html`, excluding `my-town.html` and any `index.html`; if the real pages are named differently the count will be wrong and the first real run will show it. (4) "Alerts sign-up (new-build trees)" is required on Broome and on any tree run with `--new-build`; the desk can say if every new-build tree is Broome. (5) County Today moved from every-county to Broome scope, per the desk's list. (6) For the file-plus-string features (My Town, Ayuda, EV page, Hub Alerts) I require the string inside that file. (7) The "one spot only" rule for the crisis strip is no longer a gate (the desk marker is `741741` on the homepage); it is a warning. *Assumed:* these readings; the first real-tree output settles them.

**Q-23 (Dec 9) [OPEN SCOPE QUESTION FOR DAN, via the desk] Patch B for Tioga and Jefferson.** The Dec 8 note asked for a Patch B re-cut for Broome, Tioga and Jefferson. Desk ruling Dec 9: Broome is CLOSED (re-cut shipped in the Dec 8 Broome deploy, build pfb4). No Tioga or Jefferson re-cut exists in the desk record and none is ordered. Not dropped, not started. Those two trees lack `hub-glass.css` and `img/my-list.jpg`, so B's main blocks cannot apply as written. *Assumed:* nothing started. Choice for Dan: re-cut for Tioga and Jefferson, or drop.

**Q-24 (Dec 9) Wiring the word library into live search.** Ruled Dec 9: this is a build order, logged in the recovery queue, ruled by Dan separately. *Assumed:* library stays disconnected; the audit only records the disconnect (taxonomy, category_terms, plain_probes are read only by the offline pipeline, tests and checks).

**Q-25 (Dec 9) [CLOSED Dec 9] Manifest rebuild.** Desk confirmed the file governs: 37,668 (Broome 23,854). Manifest rebuilt from the three Dec 8 VERIFIED MASTER files; `tests/preflight.test.mjs` checks listings, distinct titles (35,759) and `1_group` merged organizations (34,818) as three labelled numbers. Real-masters preflight: 13/13 pass with `BRH_MASTERS_DIR` set. Not chasing the missing 37,669th row. README counts (Q-6) are still stale.

**Q-26 (Dec 9) [CLOSED by hash check] Reference for the search-stack grade.** Reference file (Drive, 60,701 bytes, sha256 9f1cfe36...) compared with my two copies. Neither is the shipped file. Both differ from byte 341: the reference carries a listing id on 95 items (`"id":"P-9371"` and so on); neither of my copies has any. Sizes: live-build copy 59,344 (1,357 short); build copy 59,359 (1,342 short). The reference uses the folder label "Food & Nutrition" (8 times, like the live-build copy); the build copy's "Urgent needs: where to turn" (3 times) is not in the shipped file. So the shipped file is the live-build lineage plus the id fields.

**Q-27 (Dec 9) [OPEN, DAN'S RULING] Quick Exit destination.** Live Quick Exit goes to google.com; Dan's older spec says weather.com. Protected item. Desk: Dan's call; nothing on the button changes until he rules. *Assumed:* untouched.

## Answered
See `docs/RULINGS.md` (R-1..R-8, masters policy, version, current files).

## Dec 9 desk note: why Broome went 23,855 to 23,854
Desk correction (Dec 9, 15:32 ET): the Dec 8 pass count of 23,855 was correct on Dec 8. P-8700 (junk placeholder, description was a raw execution log) and P-9105 (a worker task note filed as a listing) were removed Dec 9 by the contamination fix. Governing figures: 23,854 / 3,940 / 9,874 = 37,668. Checked: neither id is in `manifest/masters_manifest.json`. The ids are permanent under R-5; these two are removals by the desk, not renumbering. Not run: a check that the removals are tombstoned in `brh_deleted_ids_v1` (that store is not in this repo).

## Dec 9 desk rulings (pass 4 grading)
- **911 screen (closed, part of Q-24):** Dan ruled Dec 9: no 911 emergency panel in Ask, because a non-emergency phrase could trigger it. The 988 panel stays as it is. Frank's 24 crisis phrases (fire, gas, carbon monoxide, stroke, choking, overdose, Spanish medical) stay out of any 911 screen permanently and route to shelves like every other phrase. Nothing for me to change.
- **Frank's numbers:** my grading stands: 62 need ids not in r231 (he claimed 47), 0 split-word rows (he claimed 12). The desk's old seating figures (1,319 / 1,320) vs my measured 1,323 stay an open discrepancy; nobody adjusts to match.
- **54 generic phrases:** held for a desk ruling.
- **Evidence for Q-24:** the library alone routes 13 of the 15 failing census sentences, fish sandwich included (Node run of the library alone, not the live page). Q-24 (wiring into live Ask), Q-23 (Patch B Tioga/Jefferson) and Q-27 (Quick Exit) stay open for Dan.
- **Registers:** targeted read stands; the desk names any register that needs a full read. P-8700 / P-9105 tombstone check belongs to the desk.
