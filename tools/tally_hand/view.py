#!/usr/bin/env python3
import json,sys,re
CO={'P':'broome','TI':'tioga','JE':'jefferson'}; C={}
for a in sys.argv[1:]:
    if not re.match(r'(P|TI|JE)-',a):
        for c in CO.values():
            m=C.setdefault(c,json.load(open(f'masters/{c}.json')))
            print(c,sorted({s for r in m for s in (r.get('shelves') or []) if a in s})[:40])
        continue
    c=CO[a.split('-')[0]]; m=C.setdefault(c,json.load(open(f'masters/{c}.json')))
    r=next((x for x in m if x['id']==a),None)
    if not r: print(a,'MISSING'); continue
    print(a,'|',r.get('name'),'| ph:',r.get('phone'),'| ad:',r.get('address'),'| hrs:',(r.get('hours') or '')[:80],'| web:',r.get('website'),'| sh:',r.get('shelves'),'| pulled' if r.get('pulled') else '','\n    TXT:',(r.get('description') or r.get('what') or '')[:int(__import__('os').environ.get('TL','230'))], ('| EM:'+r['email']) if r.get('email') else '', ('| WHO:'+str(r.get('who'))[:80]) if r.get('who') else '')
