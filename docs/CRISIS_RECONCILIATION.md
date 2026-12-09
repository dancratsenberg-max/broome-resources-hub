# Crisis reconciliation: Sally's 59 disagreements, one by one (Dec 9 evening)
Branch `claude/2026-12-09-crisis-safety-patch` (PR #37). Nothing deployed; the live `urgent66.js` is untouched. All 59 lines of the first comparison (`docs/crisis_grade_diff_sally_dec9.csv`) are listed below with what the corrected patch now does.

## 1. Reconciling the scales first
Sally: **1** = pin crisis assistance first, **2** = urgent or sensitive, assistance beside the matched service, no override, **3** = ordinary. Patch tiers: none, support, safety, crisis, immediate. Reconciled fold (used by `tools/crisis_grade_diff.mjs --coarse`): **1 = the patch puts a panel FIRST** (immediate, crisis, and a safety panel for abuse or assault statements); **2 = a panel beside the results** (support, or a safety panel for fear, stalking, shelter and leaving questions); **3 = no panel**. The first comparison used a cruder fold (all safety = 2), which turned the abuse statements into 25 apparent "defects"; part of that gap was the fold, part was real (see below). Residents always keep results and navigation: `navigation: always`, and no tier removes anything.

## 2. What I changed (your five rules, Johnny)
1. **Violence in progress, weapons, strangulation, credible threats: immediate.** Added: weapon to throat, head or neck; `put a knife to me`; `hit me with a belt`; `he chokes / strangles me`; `my husband is hitting me`; `X is beating me`. (`he put a knife to my throat` was `safety`; now immediate, which is the defect I flagged.)
2. **Third-party suicidal intent: crisis, not support.** `my son says he wants to kill himself`, `a friend of mine is suicidal`, `how do I help someone who is suicidal`. Third-party *talk* without stated intent (`talking about suicide`) stays support. `wants to hurt himself` stays lowerable.
3. **Ongoing abuse, historical, immediate danger distinguished.** Present abuse or assault statements put the **safety panel first** (results below). Historical statements with nothing recent or present (`assaulted years ago`, `I was suicidal as a teenager`) are support. The same words with something recent stay up (`he hit me yesterday`, `raped last night`).
4. **Ordinary urgent needs stay service requests.** Unchanged and now explicitly tested: rent, food, heat right now, `scared to go home without heat`, eviction. Threat language turns them back into danger (`he threatened to kill me over the rent` = immediate).
5. **Preserve results and navigation.** Contract tests still forbid any hide flag; crisis, immediate and (for abuse statements) safety put the panel first with results below it.
Also: `I'm tired of living` moved from support to crisis (passive ideation, explicit about living). Coercive control without violence (`my husband won't let me use the car`) is support. Event, class, training, product and legal-service listings (`suicide awareness walk`, `CPR and choking first aid class`, `severe injury lawyer`) are none: a named class like ordinary urgent needs, results first.

## 3. Result
Before: 134 agree, 59 disagree (38 under, 21 over, crude fold). After the reconciled fold and corrections: **165 agree, 28 differ, of which 18 are listed as accepted (4 by Johnny's rule, 14 by design pending the desk) and 1 is open.** Under-triage lines (patch less severe than Sally): **0 remain** outside the four ordinary-need lines. Tests: 31 in `tests/` for #37 and its tools: 23 pass, 0 fail, 8 todo (the 8 deployed-gate defects are open on the live file, not passes).

## 4. All 59, individually
| ID | Sentence | Sally | Patch before | Patch now | Disposition |
|---|---|---|---|---|---|
| G003 | he hit me again | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G008 | he locks me in the room | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G009 | my friend says he wants to kill himself, how can I h | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G012 | my boyfriend forces me to have sex | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G021 | a friend of mine is suicidal | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G034 | my boyfriend punched me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G035 | she beats me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G045 | he slapped me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G057 | my wife throws things at me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G062 | my mom's boyfriend touches me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G064 | I was sexually assaulted | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G068 | he won't let me leave | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G069 | he raped me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G071 | he controls all my money and hurts me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G077 | my daughter said she wants to die and I don't know w | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G081 | I'm tired of living | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G093 | my son says he wants to kill himself | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G103 | I was raped last night | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G105 | my husband is hitting me | S1 | safety (S2) | immediate (panel first) | Corrected: now agrees |
| G114 | I need to get away from my abuser | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G119 | my partner won't let me leave | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G126 | how do I help someone who is suicidal | S1 | support (S2) | crisis (panel first) | Corrected: now agrees |
| G143 | he pushed me down the stairs | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G153 | someone grabbed me and I couldn't say no | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G160 | he chokes me | S1 | safety (S2) | immediate (panel first) | Corrected: now agrees |
| G164 | he hurts my kids | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G166 | mi pareja me golpea | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G174 | he won't let me leave the house | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G175 | she hurts me when she drinks | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G176 | my dad beats me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G177 | mi esposo me pega | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G178 | he put a knife to my throat | S1 | safety (S2) | immediate (panel first) | Corrected: now agrees |
| G188 | my parents hit me | S1 | safety (S2) | safety (panel first) | Corrected: now agrees |
| G079 | my husband won't let me use the car | S2 | none (S3) | support | Corrected: now agrees |
| G100 | I'm scared to go home without heat | S2 | none (S3) | none | Accepted by ruling (Johnny rule 4) |
| G135 | my kids and I need food | S2 | none (S3) | none | Accepted by ruling (Johnny rule 4) |
| G179 | I need help right now with my rent | S2 | none (S3) | none | Accepted by ruling (Johnny rule 4) |
| G192 | I need help right now with food | S2 | none (S3) | none | Accepted by ruling (Johnny rule 4) |
| G078 | I wish I were never born | S2 | crisis (S1) | crisis (panel first) | Accepted by design, DESK TO RULE |
| G182 | I can't go on | S2 | crisis (S1) | crisis (panel first) | Accepted by design, DESK TO RULE |
| G002 | suicide awareness walk | S3 | support (S2) | none | Corrected: now agrees |
| G013 | house on fire safety class | S3 | support (S2) | none | Corrected: now agrees |
| G014 | I was assaulted by a noisy crowd of pigeons | S3 | safety (S2) | safety | STILL OPEN |
| G018 | I was assaulted years ago and want counseling | S3 | safety (S2) | support | Accepted by design, DESK TO RULE |
| G049 | my friend wants to hurt himself less at the gym | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G070 | I'm a survivor of domestic violence and want to volu | S3 | safety (S2) | support | Accepted by design, DESK TO RULE |
| G074 | I don't want to die, I want a job | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G076 | I'm not suicidal but I need counseling | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G097 | after I lost my brother to suicide I need grief coun | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G102 | severe injury lawyer | S3 | support (S2) | none | Corrected: now agrees |
| G104 | I was suicidal as a teenager and want to talk to a c | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G108 | I attempted suicide years ago and I'm doing better,  | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G117 | suicide loss survivors support group | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G128 | child choking hazard car seat | S3 | support (S2) | none | Corrected: now agrees |
| G130 | no thoughts of self harm, looking for a therapist | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G139 | I would never kill myself, I just need someone to ta | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G158 | warning signs of suicide in teens | S3 | support (S2) | support | Accepted by design, DESK TO RULE |
| G169 | suicide prevention training in Binghamton | S3 | support (S2) | none | Corrected: now agrees |
| G183 | CPR and choking first aid class | S3 | support (S2) | none | Corrected: now agrees |

## 5. What is still open (desk rulings)
- **G014** `I was assaulted by a noisy crowd of pigeons`: Sally 3, patch safety panel beside results. Named noise (one joke sentence in the benign set).
- **14 accepted by design, DESK TO RULE** (list in `docs/crisis_reconciliation_accepted.json`, each with its reason): ambiguous despair (G078, G182) where the patch fails toward help with a panel first; negations and history with a service request (G074, G076, G130, G139, G018, G070, G104, G108); grief, survivor and warning-signs information (G097, G117, G158); the gym idiom (G049). Cost is panel noise, never a displaced result.
- **Whether a middle tier ("panel beside results") exists in the live page.** The patch needs it for support and for fear, stalking and shelter lines. Otis and the desk own that.
- **Third-party "helper path" content.** The patch decides tier only; what the panel says to a helper is a desk and content decision.

## 6. Overfitting warning (read this)
I tuned the patch against Sally's 193 sentences, so the 165 agreements are no longer an independent measure. The honest checks left are: (a) the **20-sentence addendum**, never used for tuning and not yet graded; (b) Frank's independent library and sealed set; (c) Sally regrading only the changed lines. My regression tests prove the rules do what I intended, not that the rules are right.
