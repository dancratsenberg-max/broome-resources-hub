#!/usr/bin/env python3
# terse view: v.py FIELDS ID...   FIELDS letters: n name p phone a addr h hours s shelves t text(N via TL) w web e email y apply o who
import json,sys,re,os
CO={'P':'broome','TI':'tioga','JE':'jefferson'}; C={}; F=sys.argv[1]; TL=int(os.environ.get('TL','160'))
for a in sys.argv[2:]:
    c=CO[a.split('-')[0]]; m=C.setdefault(c,{x['id']:x for x in json.load(open(f'masters/{c}.json'))}); r=m.get(a)
    if not r: print(a,'MISSING'); continue
    o=[a+('(PULLED)' if r.get('pulled') else '')]
    for f in F:
        k={'n':'name','p':'phone','a':'address','h':'hours','s':'shelves','t':'description','w':'website','e':'email','y':'apply','o':'who'}[f]
        v=r.get(k) if k!='description' else (r.get('description') or r.get('what') or '')
        if k=='shelves': v=[x.split('--')[-1] for x in (v or [])]
        v=str(v or '')
        o.append(f+':'+(v[:TL] if k=='description' else v[:150]))
    print(' | '.join(o))
