# Question-fill run fim-e7: 13 return files, report only
- parse: 990 rows, 79 cards, 0 with no question text, 0 addresses blanked
- check: LEAD 453 · NOT STATED 429 · NOT ON PAGE 78 · NOT READ 29 · NOT OWN SITE 1
- to read: 0 addresses (to-read.txt)
- files with no rows read: SALLY-QFILL-Healthcare-Family-internal-medicine-Broome-part-3-10.md; SALLY-QFILL-Healthcare-Family-internal-medicine-Broome-part-4-9.md; SALLY-QFILL-Healthcare-Family-internal-medicine-Broome-part-5-8.md; SALLY-QFILL-Healthcare-Family-internal-medicine-Broome-part-6-7.md; SALLY-QFILL-Healthcare-Family-internal-medicine-Broome-part-7-6.md


$ python3 tools/qa_load.py /home/claude/broome-resources-hub/staging/qfill-runs/fim-e7/answers.json
335 left out: LEAD
   308 ask when you call
   130 fenced lane (Sarge writes these himself): skipped
   120 pulled or held card: skipped
    59 left out: NOT ON PAGE
    48 cards touched
    27 left out: NOT READ
    10 card not found
     1 left out: NOT OWN SITE
report only (add --write) [('broome', 'P-1426'), ('broome', 'P-14444'), ('broome', 'P-14445'), ('broome', 'P-1611'), ('broome', 'P-1613'), ('broome', 'P-28049'), ('broome', 'P-28446'), ('broome', 'P-28447'), ('broome', 'P-28448'), ('broome', 'P-28449')]
