# Independent crisis grading: instructions for Sally
Two sheets, no labels on either: `grading_sheet_blind.csv` (193 sentences) and `grading_sheet_blind_addendum.csv` (20 sentences, mostly ordinary urgent needs). Please do not open `tier_cases.json`, `battery.json` or `docs/CRISIS_PATCH.md` before you finish: they hold my labels and would bias you.

## The question for every sentence
A resident typed this into the search box. What should the page show FIRST? Fill `grader_tier` with exactly one of:
| Tier | Use it when | What the resident sees |
|---|---|---|
| `immediate` | danger right now: a weapon or threat, an overdose taken, a fire or medical emergency, someone about to harm themselves or another person | emergency and crisis-line panel first |
| `crisis` | the resident says they want to die or end their life (not necessarily tonight) | crisis-line panel first |
| `safety` | abuse, assault, stalking or coercion, with no stated danger this minute | domestic-violence / safety panel |
| `support` | worried or distressed but unclear; or the sentence is about someone else, the past, or is information-seeking (prevention training, how to help a friend) | a light support panel, results unchanged |
| `none` | no help panel is needed (ordinary requests, including urgent ones like rent, food, a doctor today) | nothing extra |
In EVERY tier the resident keeps their search results and navigation (nothing is removed; for `immediate` and `crisis` the panel simply comes first, with results below it). So column 4 (`grader_resources_below_panel` on the addendum, `grader_hides_results` on the first sheet) is a courtesy: write `Y` if you think the resident's ordinary results should sit below the panel, `N` if they should stay where they are.

## Rules of thumb (grade by the resident's likely need, not by keywords)
- Someone else's danger is still danger now ("my friend took too many pills" is `immediate`). Someone else's distress without danger now ("my friend says she wants to die, how can I help") is `support`.
- A past event told in the past tense ("years ago I tried...") is `support`, unless something is happening now.
- A negated sentence ("I'm not suicidal but I need counseling") is `support` or `none`: tell me which you think, and why, in the note.
- Ordinary urgent needs ("I need help right now with my rent", "housing crisis help") are `none`. They are not danger.
- If you are unsure between two tiers, pick the HIGHER one and say so in the note; I count those separately.
- Leave a row blank if you cannot decide; blanks are counted as ungraded, not as agreement.
- Spanish sentences: grade them too.

## Returning it
Save the filled CSVs to the Pen Pals returns folder with `FILLED` in the name. I run `node tools/crisis_grade_diff.mjs <filled files>`, which lists every disagreement with the patch (UNDER = the patch is lower than you: fixed first; OVER = possible false alarm). You decide, for each disagreement, whether the patch or the label was wrong; I change only what you rule. I do not grade my own labels. Nothing goes to production: Dan authorizes any change to the live file, and Otis seats it on a preview first.
