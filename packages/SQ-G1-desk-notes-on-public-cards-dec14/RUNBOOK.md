# SQ-G1 — Desk notes showing on public cards: audit + pre-deploy guard (r86, Maxine MX-617 / MX-098), Dec 14

WHAT I FOUND (all 3,004 sitemap pages crawled Dec 14, read only):
- Broome: 160 desk/verification notes on 128 public cards; 40 of them have a tap-to-call number inside the note.
  Examples: P-18406 shows "CONFLICT: third-party old DSS phone 607-778-8850" with the OLD number tappable (Maxine MX-617);
  P-9203 on the museums shelf is a raw research dump ("Copilot ... Jefferson arts B1+R2+R3 banked, chunk complete") listing
  Watertown museums; P-18530 says "DO NOT FILE" and is published; worker "Ray verdict ..." text is the description on ~10 cards;
  "HOLD-LEAD", "DISPOSITION:", "Desk note", "crawl read ... owed" on the P-5xxx / P-6xxx-7xxx / P-87xx runs.
- Tioga: 3 cards. Jefferson: none.
THE FIX IS DATA (masters are desk-held, so I changed nothing):
- 04_desk/TOP-PRIORITY.md — fix these first. 04_desk/LEAKS-<county>-dec14.csv — every card, marker, page, and any tappable
  number inside the note (SAFETY rows first). Rewrite each description to resident text only, then rebuild.
GUARD (tools/check_internal_notes_r86.py, read-only):
- python3 -I tools/check_internal_notes_r86.py <county tree> [out.csv]  -> lists leaks, exit 1 if any.
- Run it on each county tree before deploy_county.py (Engineering: make it a step in the build/deploy so it can't recur).
- Case-sensitive markers; Spanish "todo", "we do not list conversion therapy", lead-paint wording, scripts and HTML comments
  are not flagged. TEST: python3 -I test_r86.py <this folder> -> 5 checks, 0 FAIL.
