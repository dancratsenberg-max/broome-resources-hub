#!/usr/bin/env python3
import json,re,sys,collections
sys.path.insert(0,'tools/tally_hand/doors2')
from seatlib import seat
P=json.load(open('tools/tally_hand/doors2/prep.json'))
done=[];seen=set()
try: done=json.load(open('tools/tally_hand/doors2/seated.json')); seen={(d[2],d[5]) for d in done}
except FileNotFoundError: pass
for i,o in enumerate(P):
    if o['fl'] or o['fen2'] or o.get('st'): continue
    if not o['hasdoor']: o['st']='OWNER-nodoor'; continue
    k=(o['c'],o['sid'])
    if k in seen: o['st']='DUP'; continue
    r=seat(o['c'],o['slug'],o['q'],o['t3'],o['urls'])
    if r=='ok': seen.add(k); done.append([i,o['id'],o['c'],o['slug'],o['q'],o['sid']]); o['st']='SEATED'
    else: o['st']='SKIP:'+r
json.dump(P,open('tools/tally_hand/doors2/prep.json','w'),ensure_ascii=False,indent=0)
json.dump(done,open('tools/tally_hand/doors2/seated.json','w'),ensure_ascii=False,indent=0)
print(collections.Counter(o.get('st') or ('FEN2' if o['fen2'] and not o['fl'] else (o['fl'] or ['?'])[0]) for o in P))
