#!/usr/bin/env python3
import json,re,os,sys,html
J=json.load(open('tools/tally_hand/doors/jobs.json'))
CN={'Broome':'broome','Tioga':'tioga','Jefferson':'jefferson'}; HOME={'BRM':'broome','TIO':'tioga','JEF':'jefferson'}
def norm(s): return re.sub(r'[^a-z0-9]+',' ',s.lower().replace('’',"'")).strip()
LED={};GM={};MS={}
for c in CN.values():
    LED[c]={norm(x[1]):x[0] for x in json.load(open(f'sites/{c}/data/situations-all.json'))['items']}
    GM[c]=json.load(open(f'sites/{c}/data/situation-guides-{c}.json'))
    MS[c]=[r for r in json.load(open(f'masters/{c}.json')) if not r.get('pulled')]
CREW=re.compile(r'flagged|booked|[Cc]arried from|JOB-\d|\(corrected\)|for depth|lead-level|Frank|Perplexity|Rita|Annabelle|\bdesk\b|keeper|returned|Returned|not found|NOT FOUND|was found\b',re.I)
BAN=re.compile(r'741741|838255|Veterans Crisis|rise-ny|anewhopecenter|vacjc|\bCVAC\b|\bRISE\b|A New Hope|Victims Assistance Center',re.I)
EMG=re.compile(r'\b988\b|\b911\b')
FEN=re.compile(r'abus|violen|shelter|nowhere to (go|stay|sleep)|homeless|overdos|suicid|kill myself|self.harm|crisis|rape|assault|traffick|stalk|needle|syringe|naloxone|narcan|using|relaps|addict|detox|abortion|pregnan|eating disorder|purg|binge|HIV|disaster|flood|fire\b|unsafe|scared|hurt',re.I)
PH=re.compile(r'\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}')
def split_counties(body):
    m=re.split(r'\s*(?:Sources?:|Source as JOB-\d+)\s*',body,maxsplit=1); main=m[0]; src=m[1] if len(m)>1 else ''
    urls=re.findall(r'https?://[^\s;]+',body)
    segs={}
    parts=re.split(r'(?:(?<=^)|(?<=[.;] ))(Tioga|Broome|Jefferson)(?: door)?: ',main)
    if len(parts)>1:
        pre=parts[0].strip()
        for i in range(1,len(parts),2): segs[parts[i]]=parts[i+1].strip()
        return pre,segs,urls
    return main.strip(),{},urls
out=[]
for f,n,q,body in J:
    pre,segs,urls=split_counties(body); home=HOME[f[:3]]
    if not segs: segs={home.title():pre}; pre=''
    else:
        # trailing shared sentence after last county segment stays with that segment; fine
        pass
    for cname,txt in segs.items():
        c=CN[cname]; sid=LED[c].get(norm(q)); g=GM[c].get(sid) if sid else None
        slug=os.path.basename(g)[:-5] if g else None
        txt=re.sub(r'\s*No (Broome|Tioga|Jefferson)[^.]*\.','',txt).strip()
        if pre and c==home: txt=(pre+' '+txt).strip()
        fl=[]
        if not sid: fl.append('NOQ')
        elif not slug: fl.append('NOGUIDE')
        elif not os.path.exists(f'staging/situations/{c}/html/{slug}.html'): fl.append('NOHTML')
        else:
            h=open(f'staging/situations/{c}/html/{slug}.html').read()
            if 'class="which"' not in h: fl.append('NOWHICH')
            if EMG.search(txt) and not re.search(r'\b988\b',h): fl.append('EMG-NOT-CRISIS-GUIDE')
            ph=[re.sub(r'\D','',p) for p in PH.findall(txt)]
            if ph and all(p in re.sub(r'\D','',h) for p in ph): fl.append('PHONES-ALREADY-IN-GUIDE')
        if CREW.search(txt): fl.append('CREW')
        if BAN.search(txt): fl.append('BAN')
        if FEN.search(q) or (slug and FEN.search(slug)): fl.append('FENCED?')
        if '315-788-3730' in txt: fl.append('JDSS')
        out.append(dict(f=f,n=n,q=q,c=c,sid=sid,slug=slug,txt=txt,urls=urls,fl=fl))
json.dump(out,open('tools/tally_hand/doors/prep.json','w'),ensure_ascii=False,indent=0)
import collections
print(len(out),collections.Counter(x for o in out for x in o['fl']).most_common(), 'clean',sum(1 for o in out if not o['fl']))
