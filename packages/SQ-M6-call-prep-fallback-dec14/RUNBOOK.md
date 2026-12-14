# SQ-M6 — Call Prep never dead-ends (r70, Maxine MX-170/175/189), Dec 14

BEFORE: all nine Call Prep tests ended on "Writing assistant temporarily unavailable" with nothing to say, ask or write down.
AFTER: if the writing helper fails, errors or returns nothing, Call Prep shows a checklist built ONLY from that card:
- the card's own call link(s) (deduped) — or "No phone number is on this card" (nothing invented)
- the card's own hour lines, labelled "as listed on this card (check before you go)"
- a neutral opening line, questions to ask (pantry: pickup vs office hours; DSS/benefits: which program line; clinic: new patients /
  sliding scale), what to write down, and "Made from this card only. Hours and rules can change, so ask the provider."
When the helper works, behaviour is exactly as today (script + "AI suggestions, not confirmed requirements").
FILE: 01_shared/assets/card-tools.js -> /assets/card-tools.js on all 3 Hubs. Built ON SQ-M2's card-tools.js (Take With Me fix
kept: SQ-M2's own tests pass on this file). Deploy this file in place of SQ-M2's card-tools.js, or after it.
TEST: node test_r70.js <this folder> -> 16 checks, 0 FAIL (tools/minidom.js is a small test DOM, nothing installed).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge. Sally re-walk: one card of each type.
