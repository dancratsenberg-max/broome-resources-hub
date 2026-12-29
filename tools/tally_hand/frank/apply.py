#!/usr/bin/env python3
import json,re
D='Dec 29, 2026'
A=json.load(open('tools/tally_hand/frank/acts.json'))
acts=[(b,k,ids,t) for b,k,ids,t in A if not (k=='pull' and ids==['JE-3536']) and not (k=='nosite' and ids in (['JE-6567'],['JE-4076']))]
extra_merge=[['JE-3053','JE-6894'],['JE-10611','JE-5017'],['JE-0986','JE-3411'],['JE-1593','JE-4925'],['JE-6656','JE-6657'],['JE-3673','JE-4934'],['JE-2282','JE-2281'],['JE-5066','JE-7037'],['JE-2613','JE-3598'],['JE-2006','JE-5072'],['JE-3621','JE-5073'],['JE-2342','JE-2371'],['JE-6950','JE-8249'],['JE-10842','JE-10806'],['JE-3824','JE-8307'],['JE-4564','JE-6480']]
extra_nosite=['JE-4085','JE-6503','JE-4049','JE-4565','JE-8253','JE-3284','JE-1797','JE-1653','JE-4100','JE-0101']
extra_pull=[('JE-10444','In Glens Falls, outside Jefferson County.'),('JE-10850','The forest is in the Town of Montague, Lewis County, not Jefferson County.'),('JE-6621','A practice in Jefferson, Georgia, not Jefferson County, NY.')]
m=json.load(open('masters/jefferson.json')); M={r['id']:r for r in m}
HOLD=re.compile(r'marina|vacjc|Victims Assistance',re.I)
st={'pull':0,'merge':0,'nosite':0,'held':0,'miss':0}
def ok(i):
    r=M.get(i)
    if not r: st['miss']+=1; return None
    if HOLD.search((r.get('name') or '')+' '.join(r.get('shelves') or [])): st['held']+=1; return None
    return r
def pull(i,why,into=None):
    r=ok(i)
    if not r or r.get('pulled'): return
    r['pulled']=True; r['pull_reason']=f'{why[:300]} ({D}, Sarge; card fix from the wiki batches)'
    if into: r['merged_into']=into
    st['merge' if into else 'pull']+=1
def merge(ids):
    keep=next((i for i in ids if ok(i) and not M[i].get('pulled')),None)
    if not keep: return
    b=M[keep]
    for i in ids:
        if i==keep or not ok(i) or M[i].get('pulled'): continue
        a=M[i]
        for f in ('phone','website','hours','email','address'):
            if not (b.get(f) or '').strip() and (a.get(f) or '').strip(): b[f]=a[f]
        sh=[s for s in (a.get('shelves') or []) if s not in (b.get('shelves') or [])]
        if sh: b.setdefault('shelves_was',list(b.get('shelves') or [])); b['shelves']=list(b.get('shelves') or [])+sh
        b['refresh_card']=True; b['search_refresh']=True
        pull(i,'Second card for the same business as '+keep+'.',keep)
def nosite(i):
    r=ok(i)
    if not r or r.get('pulled') or not r.get('website'): return
    r['website_was']=r.get('website_was') or r['website']; r['website']=''; r['refresh_card']=True; r['search_refresh']=True; st['nosite']+=1
for b,k,ids,t in acts:
    t=re.sub(r'\*\*|Frank.s call[^.)]*[.)]?|\(Frank[^)]*\)','',t)
    if k in ('pull','pull-county'): pull(ids[0],t)
    elif k=='merge': merge(list(dict.fromkeys(ids)))
    elif k=='nosite': nosite(ids[0])
for x in extra_merge: merge(x)
for i in extra_nosite: nosite(i)
for i,w in extra_pull: pull(i,w)
r=ok('JE-3867')
if r and not r.get('pulled'): r['website_was']=r.get('website'); r['website']='https://meadowlanepark.com'; r['refresh_card']=True
json.dump(m,open('masters/jefferson.json','w'),indent=1,ensure_ascii=False); print(st)
