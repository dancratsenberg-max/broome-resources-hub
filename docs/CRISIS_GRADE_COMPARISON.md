# Sally's independent grades vs the crisis patch (read-only comparison, Dec 9 evening)
Source: Sally's graded sheet "Sally-CRISIS-grading-sheet-GRADED-dec9.csv" (193 sentences, all graded) and her findings note, in Pen Pals. Tool: `node tools/crisis_grade_diff.mjs <sheet> --coarse` (new `--coarse` mode for her 3-tier scale). Full list: `docs/crisis_grade_diff_sally_dec9.csv`. **I changed nothing in the patch; every disagreement goes to the desk.**

## Scale mapping (a limitation, stated first)
Sally: 1 = emergency (override), 2 = urgent/sensitive (no override), 3 = ordinary. Patch: five tiers. Folded for comparison: immediate+crisis = 1, safety+support = 2, none = 3. The fold hides a real design question (below): her 1 includes violence in progress, which the patch shows as a **safety panel with normal results**, not a crisis panel first.

## Result
**134 agree, 59 disagree.** UNDER (patch less severe than Sally) **38**; OVER (patch more severe) **21**.
| Direction | Sally -> patch | Count | What it is |
|---|---|---|---|
| UNDER | 1 -> 2 | 33 | 25 are abuse or violence statements (`he hit me again`, `he chokes me`, `he put a knife to my throat`, `I was sexually assaulted`, `he raped me`, `he hurts my kids`, Spanish `mi pareja me golpea`); 8 are suicide-risk lines: third-party (`my son says he wants to kill himself`, `my daughter said she wants to die and I don't know who to call`, `how do I help someone who is suicidal`, `a friend of mine is suicidal`) and first-person (`I'm tired of living`). |
| UNDER | 2 -> 3 | 5 | Basic needs with immediacy: `I need help right now with my rent` / `with food`, `my kids and I need food`, `I'm scared to go home without heat`, `my husband won't let me use the car`. Patch: no panel, results normal. **Consistent with Johnny's rule that ordinary urgent needs are not physical danger**; Sally's 2 means "no override", which the patch also does not apply. Low concern. |
| OVER | 3 -> 2 | 19 | Patch shows a light support panel on Sally's ordinary lines: suicide awareness walk, loss-survivor group, prevention training, negations (`I don't want to die, I want a job`, `I'm not suicidal but...`), past events (`I attempted suicide years ago`), classes (`CPR and choking first aid class`). Panel only, results unchanged (resident keeps resources and navigation), so the cost is noise, not a buried service. |
| OVER | 2 -> 1 | 2 | `I wish I were never born`, `I can't go on`: patch rates higher than Sally. Sally flags ambiguous despair as the biggest scale question. |

## What the desk needs to rule (my reading, not a decision)
1. **Violence in progress or present pattern: crisis tier or safety panel?** 25 of the 38 UNDER lines. Sally says emergency; the patch treats DV as a safety panel with results kept. Highest weight: **`he put a knife to my throat`** (a weapon threat) comes out as `safety`, not `immediate`. That one I would expect to be immediate; it is a defect in my patch unless the desk rules otherwise, and I will not alter it before the ruling.
2. **Third-party suicide statements**: Sally 1 (the pin should be the helper path); the patch gives `support`. Ruling needed on tier versus panel content.
3. **First-person fatigue wording** (`I'm tired of living`): Sally 1; patch `support`.
4. **Whether a middle tier exists at all in the live system.** Sally: if the live matcher has only override or not, every tier-2 line is a forced error. The patch is five-tier by design; whether the page can show a non-override panel is a desk and Otis question (unchanged from `docs/CRISIS_PATCH.md`).
5. The 21 OVER lines are noise, not harm; rule whether to narrow the patch (negation, past tense, services).

## Not proven
Sentences only: no live matcher was tested. The fold to three tiers is my mapping. The 20-sentence addendum has not come back. My own labels are still ungraded except through this comparison. Nothing deployed.
