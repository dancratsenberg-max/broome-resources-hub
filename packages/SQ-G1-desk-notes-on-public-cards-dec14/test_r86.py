#!/usr/bin/env python3
"""test_r86.py <packet> — the checker flags desk notes, not ordinary or Spanish wording, and ignores script/comments."""
import os, sys, subprocess, csv, tempfile
P = sys.argv[1]; d = tempfile.mkdtemp(); os.makedirs(d + '/sub'); n = 0; F = []
def ok(c, m):
    global n; n += 1
    if not c: F.append(m)
open(d + '/sub/a.html', 'w').write('<details class="lrow" id="r-X-1"><summary>A</summary><div class="lrowbody"><p>Call us. CONFLICT: third-party old phone <a href="tel:+16075550100">607-555-0100</a>, use org-current number</p></div></details><details class="lrow" id="r-X-2"><summary>B</summary><p>Ray verdict: VERIFIED operating.</p></details><details class="lrow" id="r-X-3"><summary>C</summary><p>Copilot (abc) - arts B1+R2+R3 banked, chunk complete</p></details>')
open(d + '/sub/b.html', 'w').write('<p>Llame al 211. Perdí todo.</p><p>We do not list conversion therapy. Lead paint testing for kids. Call to re-check hours?</p><script>var x="CONFLICT: in code"</script><!-- Desk note in comment -->')
r = subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'check_internal_notes_r86.py'), d, d + '/o.csv'], capture_output=True, text=True)
rows = list(csv.DictReader(open(d + '/o.csv'))); cards = {x['card'] for x in rows}
ok(r.returncode == 1, 'exit 1 when notes found'); ok(cards == {'X-1', 'X-2', 'X-3'}, 'flags exactly the three leaking cards: %s' % cards)
ok(any(x['level'] == 'SAFETY' and x['card'] == 'X-1' and '16075550100' in x['tappable_after'] for x in rows), 'old tappable number is SAFETY')
ok(not any(x['page'].endswith('b.html') for x in rows), 'Spanish, resident wording, script and comments not flagged')
os.remove(d + '/sub/a.html'); r = subprocess.run(['python3', '-I', os.path.join(P, 'tools', 'check_internal_notes_r86.py'), d], capture_output=True, text=True)
ok(r.returncode == 0, 'exit 0 on a clean tree')
print({'checks': n, 'FAIL': len(F), 'fails': F}); sys.exit(1 if F else 0)
