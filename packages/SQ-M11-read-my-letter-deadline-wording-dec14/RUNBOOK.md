# SQ-M11 — Read My Letter keeps the letter's own deadline wording (r80, Maxine MX-190), Dec 14

BEFORE: "Return the form within 10 days of receiving this notice" was shortened to "within 10 days", and the Hub added
"Count from the date on the letter (or the postmark)" — which changes the starting point the letter set.
AFTER (02_files/<county>/assets/letter.js, all 3 Hubs):
- The whole instruction is kept ("within 10 days of receiving this notice", "... after the date of this letter").
- If the letter names a starting point: "Count from what the letter says. If you are not sure when that was, call the number on the
  letter and ask."  If it doesn't: "The letter does not say when to start counting. Call the number on the letter and ask."
- No postmark advice anywhere. Nothing else in letter.js changes.
NOT DONE (Engineering, bigger): the no-picture question path never asks for the due date, so it can't name it (Maxine MX-190).
TEST: node test_r80.js <this folder> -> 21 checks, 0 FAIL (live file reproduces the shortening; new file keeps the full sentence).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
