# Question-fill run dec30-1922: 5 return files, report only
- parse: 310 rows, 31 cards, 0 with no question text, 0 addresses blanked
- check: NOT STATED 189 · LEAD 94 · OK 11 · NOT READ 9 · NOT ON PAGE 7
- to read: 0 addresses (to-read.txt)
- files with no rows read: SALLY-QFILL-Healthcare-Genetic-Counseling-Broome.md


$ python3 tools/qa_load.py /home/claude/broome-resources-hub/staging/qfill-runs/dec30-1922/answers.json
189 ask when you call
    94 left out: LEAD
    30 cards touched
    11 answers loaded
     9 left out: NOT READ
     7 left out: NOT ON PAGE
report only (add --write) [('broome', 'P-1261'), ('broome', 'P-14465'), ('broome', 'P-14581'), ('broome', 'P-14608'), ('broome', 'P-14609'), ('broome', 'P-15598'), ('broome', 'P-1603'), ('broome', 'P-1624'), ('broome', 'P-1647'), ('broome', 'P-16663')]
