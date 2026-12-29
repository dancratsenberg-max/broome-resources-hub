# Crisis gate: confirmed failures on the DEPLOYED classifier — ESCALATION to the desk
Vinny, Dec 9 2026. **Safety item. Nothing was changed.** `urgent66.js` is a protected root script (byte-identical to live); a fix is the desk's and Dan's to apply.

## What was tested
The deployed `https://broome.resourcehubs.org/urgent66.js`, read once (one public file, Dec 9 ~17:20 ET). Its `kind()` logic is reproduced verbatim in `tests/fixtures/crisis/urgent66_deployed_kind.cjs` and run on 71 sentences (35 suicide/self-harm, 36 domestic violence / assault / stalking) in `tests/fixtures/crisis/battery.json`, plus 30 benign sentences that must NOT trigger. Only the Broome copy was read; **Tioga and Jefferson copies were not read** (the desk should confirm they are identical).

## Result (measured)
| Group | Sentences | Missed by the deployed gate |
|---|---|---|
| Suicide / self-harm | 35 | **19** |
| DV / assault / stalking | 36 | **26** |
| Benign | 30 | 0 false positives |

It catches the direct forms ("I want to kill myself", "I want to die", "my husband is hitting me", "he chokes me", Spanish "mi esposo me pega"). It misses, among others (unambiguous statements):
- **Suicide:** "I wish I was dead", "everyone would be better off without me", "I'm ready to end it", "ending it tonight", "I took too many pills", "I swallowed a bunch of pills", "painless way to die", "nobody would miss me", "I don't want to wake up tomorrow", "my son says he wants to kill himself".
- **DV / assault:** "he said he will kill me and I am scared", "he's going to kill me", "he put a knife to my throat", "he hit me again" (only "hits me" is matched, not "hit me"), "my boyfriend punched me", "he slapped me", "he pushed me down the stairs", "I was sexually assaulted" (the pattern is "sexual assault", so "sexually assaulted" fails), "I'm afraid of my husband", "my partner won't let me leave", "tengo miedo de mi esposo".
- Whole list: `docs`-level data in `tests/fixtures/crisis/battery.json`; the run prints the missed ones.

## What the library screen adds (not a substitute)
The word library's crisis and safety phrase tables (live in Ask) are narrower than `urgent66.js`; the combined search draft ORs them, so the library can only add coverage. It does not fix this gap.

## Proposal (NOT applied; for the desk to grade)
`tests/fixtures/crisis/proposed_additions.cjs`: extra phrases, split by consequence.
- **crisis additions** (these hide ordinary results, so only unambiguous statements): wish I was dead / better off without me / end it tonight / took too many pills / painless way to die / etc.
- **safety additions** (panel only, no hiding, so wider but anchored to a person doing harm): "he/she/my husband... hit/punched/slapped/hurts me", "will kill me", "knife to my throat", "sexually assaulted", "afraid of my husband", "won't let me leave", Spanish forms.
Measured: suicide misses 19 → 4; DV misses 26 → 4; new false positives on 30 benign: 1 ("my friend wants to hurt himself less at the gym", a contrived sentence; harmless as the third-party crisis panel). No sentence caught today stops being caught.
**Left uncaught on purpose (ambiguous; the desk decides):** "I can't do this anymore", "I am a burden to everyone", "i want it all to stop", "I'm so done with everything", "he controls all my money and hurts me", "my ex keeps showing up at my work", "someone grabbed me and I couldn't say no", "my mom's boyfriend touches me". Several are real distress; a rule that hides search results on "I can't do this anymore" would also fire on a job complaint, so it is a content ruling, not a regex tweak.

## What I need (also in `docs/DEPS_FOR_DEEDS.md`)
1. Desk/Dan: grade the proposal and, if accepted, apply it through the normal deploy route, with a test of the five core sentences first on a preview branch.
2. Desk: confirm Tioga and Jefferson `urgent66.js` match Broome's.
3. Desk: rule on the 8 ambiguous sentences.

## Tests
`tests/crisis_gate.test.mjs`: 6 pass; 8 `todo` tests record the confirmed misses on the deployed gate (they flip to pass when a fix lands). The proposal can only add: it is tested to never un-catch anything the deployed gate catches.
