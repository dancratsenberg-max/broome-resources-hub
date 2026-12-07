# RULINGS — desk rulings that bind pipeline work

Source: the desk (Deeds), on Dan's word. Worker material is PROPOSED until graded. If this file and the full text in Drive disagree, the full text wins and the disagreement goes to `docs/QUESTIONS.md`. New rulings land here by dated addendum, never by edit-in-place.

## Dec 6, 2026 — first set (vinny-rulings-dec6.md, vinny-file-ruling-dec6.md, version-settlement-dec6.md)
- **R-1 YES.** Carry an additive `social_url` field through `orgs.json` so social-only orgs become `needs_person`.
- **R-2 YES.** `verified_on` is America/New_York.
- **R-3.** The outside-candidates path in `7_enrich` STAYS. The Dec 6 patch correctly killed blank-ID MATCHED rows and broke the enrich trigger as a side effect. Propose the mechanism fix on a branch; the desk grades it. Do not retire the path.
- **R-4.** Label is `v2.2.5p` everywhere. `7_enrich`'s v2.2.6 cite is fold-in leftover: relabel it. `9_ledger` basis reads `pipeline v2.2.5p`. `2_fetch` user agent: `BroomeResourcesHub coverage-check v2.2.5p (+https://broome.resourcehubs.org)`.
- **R-5 (protected set).** (1) Every master listing id is permanent: no renumbering, no reuse; deletions tombstone into `brh_deleted_ids_v1`. (2) Pipeline output never writes the `id` or `website`/source field on any row. (3) In the bundles, Quick Exit and the crisis numbers (988 / 911 / 741741) live in the homepage block of `index.html`; `brh_mylist` is owned by `window.BRHMyList` (`assets/my-list-drawer.js`, `apps/my-list/`); `restore69.js` is the one known direct writer. All hands-off. The ids themselves are the protected thing. (See Q-1 and Q-2: the bundle does not match item 3 as written.)
- **R-6 YES.** Ledger v11 situation ids are zero-padded `S0001`..`S5541`; `query_bridge.js` matches.
- **Which files are current.** Only the copies inside SEARCH-CODES-CANONICAL-v2.2.5p-Dec6: `taxonomy.json` 7,294 B (md5 554deed3...), `category_terms.json` 8,420 B (97274e60...), `plain_probes.json` 10,800 B (3a295f29...). Smaller older copies and every older zip are SUPERSEDED. Other jobs' copies (situations-mapping-dec6/inputs, overnight-nov24, county-builds) are not mine: leave them alone.
- **Version.** v2.2.5p is the only current code (Dan's Dec 6 order). v2.2.6 is superseded, not to be run; its two good pieces (the 7_enrich fix and the outside-candidates patch) are already folded in. A version changes only by a new dated order.
- **`shared_phones.txt`** does not exist and never did. Optional; run without it. A run's `auto_shared_phones.txt` becomes the seed.
- **Returns land** in the Pen Pals folder in Drive.

## Dec 6, 2026 — second set (Deeds, with Dan at the desk)
- **Masters policy ADOPTED.** Fixtures plus a manifest in the repo; NEVER the full masters. The manifest carries the 36,316 ids and per-county counts. One authoritative copy stands desk-side.
- **R-7 YES.** `8_queue` reads the ledger's `desk_listings` and `desk_evidence`. Desk columns govern where present; the worker columns (`listings`, `evidence`) fill only where the desk columns are empty.
- **R-8 YES.** The id/website fence covers derived fields too, including `website` in `orgs.json`. Derived files are read-only copies of those fields.
- **Working order.** The seven items start in order on `claude/` branches only. Full copies of returns keep landing in the Pen Pals folder until the desk verifies the first repo return; pointers after that.
- **Bundle.** The split bundle in Pen Pals is the test input (A1, A2, B-data, listings part1/part2, sub1/2/3). The earlier A-code, A3 and A4 zips and the old single zip are superseded.

## Record counts (grade against these, never against old notes)
Masters: 36,316 = Broome 23,053 + Tioga 3,758 + Jefferson 9,505 (crew rulebook, Dec 6). `1_group` on the real masters gives 33,838 orgs (21,119 + 3,595 + 9,124).


## Second round (Dec 7, from Deeds; `vinny-rulings-2-dec7.md` in Pen Pals)
- **Q-10 (generic domains): control decides, not the host.** An org-controlled page on a generic host (linktr.ee, sites.google.com/view/<org>, the org's own Facebook page) is the org's OWN source when identifiably its own: its name, its phone/address matching the record, or linked from the org's other channels. A directory entry the org did not publish (yellowpages, Yelp, BBB, chamber listings) is NOT an own source: phone-fallback tier only. It can corroborate a published phone; it cannot verify a listing.
- **Q-5 / Q-12: ENFORCE the `1_group` fence.** Enforce means route the violation to the review queue, never silently drop a record. If the QUESTIONS.md text is narrower, that text governs and the desk corrects at grading.
- **Q-1 / Q-2 / Q-14: confirmed.** The protected set is fenced by PATTERN across the whole bundle, not by file list: the ID shapes (P-, TI-, JE-), the id/website field names, the Quick Exit and crisis strings (988 / 911 / 741741), and brh_mylist / BRHMyList. The 1,029-file baseline is the foundation.
- **8_queue jump: HOLD.** No real `2_fetch` until the desk checks the 244 -> 1,432 jump with Vinny. Likely R-7 expansion (desk_listings carries several listings per situation row); likely is not verified.
- **BRH_MASTERS_DIR:** desk-side, in the master-build folder (Broome/Tioga/Jefferson VERIFIED MASTER.csv). Real-count preflight runs desk-side.
- **Next work approved:** F-05..F-22 remainder in severity order.
