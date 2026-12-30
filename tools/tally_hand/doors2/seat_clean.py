#!/usr/bin/env python3
import json,re,sys
sys.path.insert(0,'tools/tally_hand/doors2')
from seatlib import seat,polish
P=json.load(open('tools/tally_hand/doors2/prep.json'))
def pol(t):
    t=re.sub(r'[:,]\s*[^:;,()]*\bdoor\b[^;()]*','',t); t=polish(t).strip()
    return t if t.endswith(('.',')')) else t+'.'
done=[];skip=[];seen=set()
for i,o in enumerate(P):
    if o['fl']: continue
    if re.search(r'victim|cps|child-abuse',o['slug']): o['fl']=['FEN']; continue
    k=(o['c'],o['sid'])
    if k in seen: o['fl']=['DUP']; continue
    seen.add(k)
    t=pol(o['t2'])
    r=seat(o['c'],o['slug'],o['q'],t,o['urls'])
    if r=='ok': done.append((i,o['id'],o['c'],o['slug'],o['q'])); o['fl']=['SEATED']
    else: skip.append((i,r)); o['fl']=['ONGUIDE' if 'already' in r else 'NOWHICH']
json.dump(P,open('tools/tally_hand/doors2/prep.json','w'),ensure_ascii=False,indent=0)
json.dump(done,open('tools/tally_hand/doors2/seated1.json','w'),ensure_ascii=False,indent=0)
print(len(done),'seated',skip)
