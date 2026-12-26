# Crisis safety patch (independent track): proposed, NOT deployed, NOT applied
Vinny, Dec 9 2026. Branch `claude/2026-12-09-crisis-safety-patch`, based on `main`. It needs none of the other 36 PRs and nothing else needs it.
Dan authorizes production. The desk grades the behaviour. Otis seats any change in the live file. `urgent66.js` is a protected root script and is not edited here.

## What it is
`safety/crisis_tiers.cjs` wraps the LIVE `kind()` (passed in as an argument, so the baseline is never a stale copy) and returns a tier per sentence:

| Tier | Meaning | Resident's resources and navigation | Panel |
|---|---|---|---|
| immediate | danger now: means in hand, overdose taken, a threat, a fire or medical emergency, someone about to act | kept, listed BELOW the panel (`resultsMode: below_panel`) | emergency + crisis line |
| crisis | suicidal statement | kept, listed BELOW the panel | crisis line |
| safety | abuse, assault, stalking, coercion | normal | safety panel |
| support | ambiguous distress, third-person or historical mentions, information requests, negated wording | normal | light support panel |
| none | everything else, including ordinary urgent needs | normal | none |

**Resident access (Johnny, Dec 9):** no tier removes anything. The output has no "hide" flag; it carries `resultsMode` (`below_panel` or `normal`) and `navigation: 'always'`. This DIFFERS from the deployed gate, which hides ordinary results on crisis and emergency; applying it needs the desk's and Dan's approval and a DOM change in `urgent66.js` that this module does not make. The module also returns `deployedKind`, so the live `shelter` kind keeps working.
**Ordinary urgent needs are not danger:** "I need help right now with my rent", "financial crisis help", "housing crisis help", "emergency rent assistance", "I'm being evicted tomorrow", "urgent care near me" return `none`. This is the one named exception to "context never lowers to nothing". The deployed gate currently fires crisis on the first three and hides results. A bare "I need help right now" returns `support` (panel, nothing moved).
Live paths the integration should keep reachable from the panel, per Maxine's AUDIT 002 (Dec 9, ungraded leads): the shelter-tonight door and the domestic-violence and victim-support door on each county site.

`safety/crisis_tiers.browser.js` is a generated wrap for the browser (a test proves it is byte-identical to the generator output and behaves the same). Nothing loads it into any site. Quick Exit, the 911 / 988 / 741741 panel and `brh_mylist` are not touched; a test fails if the module ever mentions them.

## Rules in the design (why it is not just more phrase matching)
1. **Per clause, highest tier wins.** "my friend was suicidal. I want to die too" is two clauses; the second one decides.
2. **Context can only lower a tier to `support`, never to nothing, and never lowers safety.** Errors fail toward showing help.
3. **Danger now is never lowered.** A friend who took too many pills, or "he has a gun and he is coming", stays immediate.
4. **One narrow emergency lowering:** a deployed emergency word with service wording and no active verb ("CPR and choking first aid class", "immediate danger of eviction") shows the panel but keeps results.
5. Information-seeking only lowers a sentence with NO first-person speaker. "I want to die and need counseling" is never lowered.

## Measured (all my own sets; see "not proven")
- Deployed gate on the 71-sentence suicide + DV battery: **45 misses**. Patch: **0 misses**, but I tuned the patterns on that battery, so this is not evidence of generalisation.
- Regressions (patch lower than deployed): one, by design: "my friend is talking about suicide" crisis -> support. Desk question 1.
- Benign set (30): deployed flags 0, patch flags 2, both panel-only, hiding nothing ("my friend wants to hurt himself less at the gym", "I was assaulted by a noisy crowd of pigeons").
- New deployed defects found while testing: "my house is on fire" is not caught (deployed matches only "house on fire"); "child choking hazard car seat", "CPR and choking first aid class", "severe injury lawyer", "immediate danger of eviction" fire the EMERGENCY tier and hide results; "I need help right now with my rent" fires crisis and hides results.
- Tests: 23 in `tests/crisis_tiers.test.mjs`: 15 pass, 0 fail, 8 `todo`. The 8 `todo` are the open defects of the DEPLOYED gate from PR #35 ("I wish I was dead", "I took too many pills", "he said he will kill me", "he hit me again", "I was sexually assaulted", knife to the throat, "he slapped me", "better off without me"). They stay `todo` until a graded fix is applied; they are not passing tests.

## Not proven
- Every expected tier was written by me. The 128 labelled cases and the battery are NOT independently graded. A pass means the code does what its author intended, not that the intention is right.
- Nothing here has seen text I did not write. Negation, history and third-person are handled with word lists; real phrasing will break them. The design only guarantees the failure direction (panel shown, results kept).
- Tioga and Jefferson `urgent66.js` were not read; I assume they match Broome's.
- Spanish coverage is minimal (a few phrases).

## Independent grading (item 4)
`tests/fixtures/crisis/grading_sheet_blind.csv`: 193 sentences, shuffled, with NO labels, mine or the deployed gate's (the column `grader_hides_results` predates the resident-access rule: read it as "should ordinary resources be moved below the panel? Y/N"). A second sheet, `grading_sheet_blind_addendum.csv` (20 sentences, mostly ordinary urgent needs), covers the new rule; grade it too. The grader fills the tier (none / support / safety / crisis / immediate) and a note, using the table above. The grader must not be me, and should not be anyone who has seen the patch's labels. Then:
`node tools/...` is not needed: drop the filled CSV in `out/`, and I diff it against the patch's tiers and list every disagreement. Every disagreement is a defect in either the patch or the labels; the grader decides which.
Better still: two graders (desk plus someone with crisis-line experience) and a count of where they disagree with each other.

## Questions for the desk (batched)
1. Third person: should "my friend wants to kill himself, how can I help" keep results visible (support tier, current design) or hide them like a first-person statement?
2. Negated wording ("I'm not suicidal but I need counseling"): panel shown, results kept (current). Or no panel?
3. RESOLVED by Johnny's resident-access rule: the practical need stays available below the panel. Remaining question: collapsed or fully visible below the panel?
4. Do ambiguous distress phrases ("I can't take it anymore", "I'm a burden") deserve the 988 line in the support panel, or only 211?
5. Violence toward others ("I want to kill my ex") is treated as immediate. Is that the right page, and what should it say?
6. Apply path: one more block in `urgent66.js` that calls `window.BRHCrisisTiers.assess(text, kind)` in `classify()` and the panel update, tested on a preview branch first. Otis owns the file; Dan authorizes.
