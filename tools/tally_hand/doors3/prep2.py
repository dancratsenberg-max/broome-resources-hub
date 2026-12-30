#!/usr/bin/env python3
import json,re,os,difflib,collections,html
R=json.load(open('tools/tally_hand/doors3/rows.json'))
J={(f,int(n)):q for f,n,q,b in json.load(open('tools/tally_hand/doors/jobs.json'))}
HOME={'BRM':'broome','TIO':'tioga','JEF':'jefferson'}
def norm(s): return re.sub(r'[^a-z0-9]+',' ',s.lower().replace('’',"'")).strip()
LED={};GM={};TIT={}
for c in HOME.values():
    it=json.load(open(f'sites/{c}/data/situations-all.json'))['items']
    LED[c]={norm(x[1]):x[0] for x in it}; TIT[c]={x[0]:x[1] for x in it}
    GM[c]=json.load(open(f'sites/{c}/data/situation-guides-{c}.json'))
CREW=re.compile(r'flagged|booked|[Cc]arried from|JOB-\d|\(corrected\)|for depth|lead-level|queue lead|Frank|Perplexity|Rita|Annabelle|\bdesk\b|keeper|as returned|returned|not found|NOT FOUND|unverified|withheld|proved|reconcile',re.I)
BAN=re.compile(r'741741|838255|Veterans Crisis|rise-ny|anewhopecenter|vacjc|\bCVAC\b|\bRISE\b|A New Hope|Victims Assistance Center|syringe|needle|Henderson Harbor',re.I)
EMG=re.compile(r'\b988\b|\b911\b')
FEN=re.compile(r'abus|violen|shelter|nowhere to (go|stay|sleep)|homeless|overdos|suicid|kill myself|self.harm|crisis|rape|assault|traffick|stalk|naloxone|narcan|using|relaps|addict|detox|abortion|pregnan|eating disorder|purg|binge|HIV|disaster|flood|fire\b|unsafe|scared|hurt|attack|robbed|mugged|controlling|protective order|recovery|drinking|sober|mental|depress|grief',re.I)
PH=re.compile(r'\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}')
out=[]
for r in R:
    ref=r['ref']; pre=r['id'].split('-')[0]
    refs=re.findall(r'(BRM|TIO|JEF)-SIT-B(\d+)(?:[^;\]]*?JOB-(\d+))?',ref)
    kind={'HD':'held','RSP':'third','QSP':'qsp'}.get(pre,'second')
    door=r['door']; tail=r['tail']
    if kind=='qsp':
        b=re.search(r'\*\*Fix:\s*(.*?)\*\*',door); door=b.group(1) if b else door
        door=re.sub(r'\s+door(?=[\s.;—]|$)','',door)
    if not refs:
        c={'broome':'broome','tioga':'tioga','jefferson':'jefferson'}.get(r['cty']); refs=[(c[:3].upper() if c else '?','0','')]
    for k3,b,n in refs:
        c=HOME.get(k3) or {'BRO':'broome','TIO':'tioga','JEF':'jefferson'}.get(k3)
        if not c: out.append(dict(r,c=None,fl=['NOCOUNTY'])); continue
        q=r['q']; f=f'{k3}-SIT-B{b}'
        if n and (f,int(n)) in J: q=J[(f,int(n))]
        sid=LED[c].get(norm(q)); how='exact'
        if not sid:
            cand=difflib.get_close_matches(norm(q),list(LED[c]),n=1,cutoff=0.8)
            if cand: sid=LED[c][cand[0]]; how='fuzzy'
        g=GM[c].get(sid) if sid else None
        slug=os.path.basename(g)[:-5] if g else None
        fl=[]
        txt=door
        if not sid: fl.append('NOQ')
        elif not slug: fl.append('NOGUIDE')
        else:
            hp=f'staging/situations/{c}/html/{slug}.html'
            if not os.path.exists(hp): fl.append('NOHTML')
            else:
                h=open(hp,encoding='utf-8').read()
                if 'class="which"' not in h: fl.append('NOWHICH')
                if EMG.search(txt) and not re.search(r'\b988\b',h): fl.append('EMG')
                if html.escape(TIT[c][sid],quote=True) in h or TIT[c][sid] in h: fl.append('ONGUIDE')
        if sid and not slug and EMG.search(txt): fl.append('EMG')
        if not sid and EMG.search(txt): fl.append('EMG')
        if CREW.search(txt): fl.append('CREW')
        if BAN.search(txt+' '+q): fl.append('BAN')
        if kind=='held' or FEN.search(q) or (slug and FEN.search(slug)): fl.append('FEN')
        if not PH.search(txt) and not re.search(r'[a-z0-9-]+\.(gov|org|com|net|mil|edu)',txt+' '+tail): fl.append('NODOOR')
        out.append(dict(id=r['id'],kind=kind,c=c,f=f,n=n,q=(TIT[c][sid] if sid else q),lab=r['q'],sid=sid,how=how if sid else '',slug=slug,txt=txt,tail=tail,fl=fl))
json.dump(out,open('tools/tally_hand/doors3/prep.json','w'),ensure_ascii=False,indent=0)
print(len(out),collections.Counter(x for o in out for x in o['fl']).most_common())
print('by first flag',collections.Counter((o['fl'] or ['CLEAN'])[0] for o in out))
print('clean by county',collections.Counter(o['c'] for o in out if not o['fl']))
print('fuzzy',sum(1 for o in out if o.get('how')=='fuzzy'))
