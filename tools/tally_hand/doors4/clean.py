#!/usr/bin/env python3
import json,re,collections
P=json.load(open('tools/tally_hand/doors4/prep.json'))
CW=r'(?:flagged|booked|queue lead|lead number|lead and return|returned|as returned|withheld|non-held|variant|reconcile|proved|unverified|confirmed in return|per guardrails)'
OTHER={'tioga':r'Broome County|Jefferson County|Binghamton|Watertown|Broome/Jefferson',
       'broome':r'Tioga County|Jefferson County|Owego|Watertown|serves Tioga',
       'jefferson':r'Tioga County|Broome County|Owego|Binghamton|Johnson City|serves Tioga'}
HOMEW={'tioga':r'Tioga','broome':r'Broome(?!/Jefferson only)|Binghamton','jefferson':r'Jefferson|Watertown'}
PH=re.compile(r'\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}')
DOM=re.compile(r'(?:https?://)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:gov|org|com|net|mil|edu)(?:/[^\s,;)]*)?)')
def clean(o):
    t=o['txt']; c=o['c']
    t=re.sub(r'\s*\([^)]*'+CW+r'[^)]*\)','',t)
    t=re.sub(r'\s*Held doors? withheld[^.]*\.?','',t)
    segs=[s.strip() for s in re.split(r';\s*',t) if s.strip()]
    keep=[]
    for s in segs:
        if re.search(CW,s):
            s2=re.split(r'\s*[,—]\s*(?=[^,—]*'+CW+r')',s)[0].strip()
            s=s2 if not re.search(CW,s2) else ''
        if not s: continue
        keep.append(s)
    k2=[s for s in keep if not (re.search(OTHER[c],s) and not re.search(HOMEW[c],s))]
    if k2: keep=k2
    t='; '.join(keep).strip(' ;,.—')
    t=re.sub(r'\s+—\s+',': ',t)
    urls=[]
    for m in DOM.finditer(o['tail']+' '+o['txt']):
        u=m.group(1).rstrip('.')
        if u not in urls: urls.append(u)
    if t and not PH.search(t) and urls and urls[0].split('/')[0] not in t: t+=f' ({urls[0]})'
    if t: t=t[0].upper()+t[1:]+('' if t.endswith(('.',')')) else '.')
    return t,urls
for o in P:
    o['t2'],o['urls']=clean(o)
    fl=[x for x in o['fl'] if x not in('CREW','NODOOR')]
    if not o['t2'] or re.search(CW+r'|Frank|Rita|Annabelle',o['t2']): fl.append('CREW')
    elif not PH.search(o['t2']) and not o['urls']: fl.append('NODOOR')
    o['fl']=fl
json.dump(P,open('tools/tally_hand/doors4/prep.json','w'),ensure_ascii=False,indent=0)
print(collections.Counter((o['fl'] or ['CLEAN'])[0] for o in P))
