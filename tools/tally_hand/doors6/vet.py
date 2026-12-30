#!/usr/bin/env python3
import json,re,collections,sys
sys.path.insert(0,'tools/tally_hand/doors2')
from seatlib import polish
P=json.load(open('tools/tally_hand/doors6/prep.json'))
STOP=set('nys new york state county of the and for office department services service program center inc society line help hotline national us broome tioga jefferson binghamton owego watertown family court clerk intake serves call text your emergency assistance opportunities community'.split())
def tok(s): return {w for w in re.findall(r'[a-z]{3,}',s.lower())}-STOP
idx=collections.defaultdict(set)
for c in ('broome','tioga','jefferson'):
    for r in json.load(open(f'masters/{c}.json')):
        if r.get('pulled'): continue
        for p in re.findall(r'\d{3}\D{0,2}\d{3}\D?\d{4}',str(r.get('phone') or '')):
            idx[re.sub(r'\D','',p)[-10:]].add(r['name'])
PHR=re.compile(r',?\s*\(?(?:1-)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?:\s+option \d)?')
FSLUG=re.compile(r'abus|violence|shelter|homeless|couch-surfing|overdose|crisis|suicid|assault|traffick|stalk|using|relapse|addict|detox|recovery|sober|drinking|alcohol|pregnan|abortion|eating|hiv|disaster|flood|emergency-prep|hazards|mental|depress|grief|ptsd|trauma|victim|cps|order-of-protection|release-nowhere|day-warm|community-violence|harm')
FQ=re.compile(r'abus|violen|shelter|homeless|overdos|suicid|rape|assault|traffick|stalk|relaps|addict|detox|abortion|pregnan|eating|HIV|flood|survivor|recovery house|protective order|controlling',re.I)
stripped=collections.Counter()
for o in P:
    segs=[]
    for seg in re.split(r';\s*',o['t2'].rstrip('.')):
        st=tok(seg)
        def rep(m):
            d=re.sub(r'\D','',m.group(0))[-10:] if 'option' not in m.group(0) else re.sub(r'\D','',m.group(0).split('option')[0])[-10:]
            if any(tok(n)&st for n in idx.get(d,[])): return m.group(0)
            stripped[d]+=1; return ''
        segs.append(PHR.sub(rep,seg).strip(' ,'))
    t=re.sub(r'[:,]\s*[^:;,()]*\bdoor\b[^;()]*','','; '.join(s for s in segs if s))
    t=polish(t).strip()
    u=o['urls'][0].rstrip('/') if o['urls'] else ''
    if t and not re.search(r'\d{3}[-. ]\d{3}[-. ]\d{4}',t) and u and u.split('/')[0] not in t: t+=f' ({u})'
    t=t.replace('/)',')')
    o['t3']=t if t.endswith(('.',')')) else t+'.'
    o['hasdoor']=bool(re.search(r'\d{3}[-. ]\d{3}[-. ]\d{4}',t) or u)
    o['fen2']=bool(o['kind']=='held' or FQ.search(o['q']) or (o['slug'] and FSLUG.search(o['slug'])))
json.dump(P,open('tools/tally_hand/doors6/prep.json','w'),ensure_ascii=False,indent=0)
json.dump(stripped,open('tools/tally_hand/doors6/phones_stripped.json','w'))
print('stripped phones',len(stripped),sum(stripped.values()),'| fen2',sum(o['fen2'] for o in P),'| nodoor',sum(not o['hasdoor'] for o in P))
