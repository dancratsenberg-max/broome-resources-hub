# SQ-S4 — "Say It Like a Resident" (Maxine): Search r73 + Ask r74, all 3 Hubs, Dec 14

Maxine's nine phrases, before -> after (Search, first result):
- "I need food tonight" -> free community meals (was: pantry / health-home food help)
- "I need a place to sleep tonight with my kids" -> county shelter intake first: P-011 / TI-4439 / JE-8024 (was: safe-sleep cribs, The Laughing Place, Sponges the kid place)
- "they are going to shut my power off tonight" -> HEAP (was: Joe Signs Power Equipment, Power Hitters)
- "I need a ride to the docter" -> medical rides (typo ok)
- "my benfits got cut off" -> county DSS + fair hearing / legal aid (was: sharps drop-off, Darlene's Classic Cuts, Prime Cut Lawn Care)
- "I need work" -> county career center first (was: Warriors to Work, Ice Cream Works, Hutchinson's Boat Works)
- "my landlord won't turn the heat on" -> tenants' rights + code enforcement (was: Vaccines for Children, Brewed on Main, Shangri-La)
- "someone at home is scaring me" / Spanish food sentence: already fixed in SQ-S2, kept.
Ask: "someone at home is scaring me" (and "I don't feel safe at home", "my husband threatens me", the Spanish sentence) now opens
"Your safety comes first" + safety planning (was: zero matches). "my benfits got cut off" / "my SNAP got cut off" / "my medicaid was denied"
find a new situation "My benefits were cut off, reduced or denied" built only from that county's own listings (DSS + appeals/legal aid).
FILES / ORDER:
- search/02_files/<county>/phase20-search.js — built ON SQ-S3 (chain SQ-J2 -> SQ-S1 -> SQ-S2 -> SQ-S3 -> this). Deploy this file.
- ask/02_files/<county>/ask/index.html — built ON SQ-A2 (which is on SQ-J2). ask/02_files/<county>/ask/data.js — Tioga/Jefferson built ON SQ-A1, Broome on live. Deploy these.
TESTS: search/test_r73.py (143/0), ask/test_r74.py (146/0) — commands in each folder's header line. Ordinary searches and all other Ask sentences unchanged.
DESK: 04_desk CSV (TI-4302 and P-25878 misfiled; Tioga tenants-rights gap for Frank; Find My Situation data notes).
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
