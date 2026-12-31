# Question-fill run dec31-morning: 7 return files, report only
- parse: 500 rows, 50 cards, 0 with no question text, 0 addresses blanked
- check: NOT STATED 370 · LEAD 105 · NOT READ 15 · NOT ON PAGE 7 · OK 3
- to read: 0 addresses (to-read.txt)
- files with no rows read: RITA-pantries-Broome.md


$ python3 tools/qa_load.py /home/claude/broome-resources-hub/staging/qfill-runs/dec31-morning/answers.json
370 ask when you call
   105 left out: LEAD
    48 cards touched
    15 left out: NOT READ
     7 left out: NOT ON PAGE
     3 answers loaded
report only (add --write) [('broome', 'P-1259'), ('broome', 'P-12798'), ('broome', 'P-12822'), ('broome', 'P-13344'), ('broome', 'P-13385'), ('broome', 'P-13829'), ('broome', 'P-14050'), ('broome', 'P-14155'), ('broome', 'P-14164'), ('broome', 'P-14460')]
