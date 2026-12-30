#!/usr/bin/env python3
import json,re,html,os,collections
P=json.load(open('tools/tally_hand/doors3/prep.json'))
done=[]; seen={(d[2],d[5]) for d in json.load(open('tools/tally_hand/doors2/seated.json'))}
C3=('broome','tioga','jefferson')
L={c:json.load(open(f'sites/{c}/data/situations-all.json')) for c in C3}
G={c:json.load(open(f'sites/{c}/data/situation-guides-{c}.json')) for c in C3}
OV={c:json.load(open(f'staging/situations/{c}/guide_overrides.json')) for c in C3}
def seat(c,slug,q,t,urls,sid):
    hp=f'staging/situations/{c}/html/{slug}.html'; sp=f'staging/situations/{c}/spec/{slug}.json'
    if not os.path.exists(hp): return 'no guide file'
    h=open(hp,encoding='utf-8').read()
    if q in h or html.escape(q,quote=True) in h: return 'question already on the guide'
    src=f"{q}: {' ; '.join(urls[:3]) or 'the office’s own page'}. Checked Dec 29, 2026."
    ids=[int(x) for x in re.findall(r'<li id="s(\d+)"',h)]
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    if m and ids:
        n=max(ids)+1; s2=re.search(r'<li id="s%d".*?</li>'%(n-1),h,re.S); pos=s2.end()
    else:
        a=h.find('<ol class="src">'); k=h.find('</ol>',a) if a>=0 else -1
        if k<0: return 'no source list'
        n=(max(ids)+1) if ids else len(re.findall(r'<li',h[a:k]))+1; pos=k
    sup=f'<sup><a href="#s{n}">{n}</a></sup>'
    safe=f'<a href="https://{c}.resourcehubs.org/topics/safety-and-crisis-help.html">Safety page</a>'
    th=html.escape(t,quote=False).replace('{S}',safe)
    h=h[:pos]+f'<li id="s{n}">{html.escape(src,quote=False)}</li>'+h[pos:]
    row=f'<div><b>{html.escape(q,quote=True)}</b><p>{th}{sup}</p></div>'
    m=re.search(r'(<div class="which">.*?)(</div></div>)',h,re.S)
    if m: a=m.end(1)+6; h=h[:a]+row+h[a:]
    else:
        k=h.find('<h2 id="do-this-first">'); k=k if k>=0 else h.find('<h2 id="who-it-helps">')
        if k<0: return 'no anchor'
        h=h[:k]+'<h2 id="which">Which one sounds like you?</h2><div class="which">'+row+'</div> '+h[k:]
    open(hp,'w',encoding='utf-8').write(h)
    try:
        j=json.load(open(sp,encoding='utf-8')); j.setdefault('which',[]).append([q,th+sup]); j.setdefault('sources',[]).append(src); json.dump(j,open(sp,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    except FileNotFoundError: pass
    if G[c].get(sid)!=f'situations/guide/{slug}.html': G[c][sid]=OV[c][sid]=f'situations/guide/{slug}.html'
    return 'ok'
SAFE='If you are in danger right now, go to the {S}. '
DV='NYS Domestic and Sexual Violence Hotline, 1-800-942-6906.'
OVS='NYS Office of Victim Services, 1-800-247-8035'
DHR='NYS Division of Human Rights, 844-697-3471.'
TG='If the grief is more than you can carry, call or text 988. Tioga County Mental Hygiene offers counseling.'
HAND={
0:'Jefferson County DSS, 315-785-3000, runs Child Protective Services; ask for your caseworker. Legal Aid Society of Mid-New York, Watertown, 315-955-6700.',
2:None,56:None,73:None,75:None,
3:'Jefferson County Family Court. Legal Aid Society of Mid-New York, Watertown, 315-955-6700.',
5:'Planned Parenthood (plannedparenthood.org/planned-parenthood-southern-finger-lakes). Mothers & Babies, 607-772-0517.',
7:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',8:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',11:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',12:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',13:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',14:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',15:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',16:'Legal Aid Society of Mid-New York, Binghamton, 607-231-5900.',
24:'Stray Haven Humane Society, Waverly (strayhaven.org).',26:'LawNY in Ithaca serves Tioga, 607-273-3667.',
34:'LawNY in Ithaca serves Tioga, 607-273-3667.',35:'LawNY in Ithaca serves Tioga, 607-273-3667.',38:'LawNY in Ithaca serves Tioga, 607-273-3667.',42:'LawNY in Ithaca serves Tioga, 607-273-3667.',
36:'Tioga County DSS, 607-687-8300.',37:'Tioga County DSS, 607-687-8300.',
50:'Ask the Jefferson County Family Court clerk to explain the order (nycourts.gov/court/directory/profile.shtml?county=Jefferson).',
58:'A pharmacist or doctor. The CDC explains lice treatment (cdc.gov/lice/about/index.html).',59:'A pharmacist or doctor. The CDC explains lice treatment (cdc.gov/lice/about/index.html).',
65:'Your health insurer. The NYS Department of Financial Services explains health insurance rules (dfs.ny.gov/consumers/health_insurance).',
67:'Your primary care provider. The National Heart, Lung, and Blood Institute explains sleep apnea (nhlbi.nih.gov/health/sleep-apnea).',
69:'The NYS OASAS HOPEline, 1-877-846-7369, can point you to recovery community centers (oasas.ny.gov/recovery-support-services).',
71:'NYS OASAS lists treatment programs (oasas.ny.gov/treatment).',72:'NYS OASAS lists treatment programs (oasas.ny.gov/treatment).',
}
LAS=None
GMAP={}
NEWQ={}
def folder_for(c,slug):
    tgt=f'situations/guide/{slug}.html'; f={x[0]:x[2] for x in L[c]['items']}
    cnt=collections.Counter(f[s] for s,g in G[c].items() if g==tgt and s in f)
    return cnt.most_common(1)[0][0] if cnt else None
log=collections.Counter(); back=[]
for i,o in enumerate(P):
    if o.get('st') in ('SEATED','DUP'): continue
    f=o['fl']; c=o['c']
    def bk(why): back.append(dict(id=o['id'],c=c,q=o['q'],door=o['txt'],why=why)); o['st']='BACK:'+why; log[why]+=1
    if 'BAN' in f: bk('touches a Dan hold'); continue
    if 'EMG' in f and o['kind']!='held': bk('911 or 988 on a non-crisis question (waiting on Dan)'); continue
    if i in HAND and HAND[i] is None: bk('door does not fit or has no checked phone'); continue
    if f[:1]==['ONGUIDE']: bk('question already on the guide'); continue
    t=HAND.get(i)
    if o['fen2'] and t is None: bk('fenced lane, no row written'); continue
    if t is None:
        if not o['hasdoor']: bk('no phone and no web address'); continue
        t=o['t3']
    sid=o['sid']; slug=o['slug']
    if not sid:
        slug=NEWQ.get(i)
        if not slug: bk('question not in the ledger and the sheet gives only a short label'); continue
        fo=folder_for(c,slug)
        if fo is None or not os.path.exists(f'staging/situations/{c}/html/{slug}.html'): bk('no guide to hang it on'); continue
        n=max(int(x[0][1:]) for x in L[c]['items'] if x[0][0]=='S')+1; sid=f'S{n}'
        L[c]['items'].append([sid,o['q'],fo,[],[]]); L[c]['folders'][fo]['count']+=1; o['sid']=sid; log['question added']+=1
    if not slug: slug=GMAP.get((c,sid))
    if not slug: bk('no released guide to hang it on (Tioga legal questions)' if c=='tioga' else 'no guide to hang it on'); continue
    if (c,sid) in seen: o['st']='DUP'; continue
    r=seat(c,slug,o['q'],t,o['urls'],sid)
    if r=='ok': seen.add((c,sid)); done.append([i,o['id'],c,slug,o['q'],sid]); o['st']='SEATED'; log['seated']+=1
    else: bk(r)
for c in C3:
    json.dump(L[c],open(f'sites/{c}/data/situations-all.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(G[c],open(f'sites/{c}/data/situation-guides-{c}.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(OV[c],open(f'staging/situations/{c}/guide_overrides.json','w'),ensure_ascii=False,indent=0)
json.dump(P,open('tools/tally_hand/doors3/prep.json','w'),ensure_ascii=False,indent=0)
json.dump(done,open('tools/tally_hand/doors3/seated.json','w'),ensure_ascii=False,indent=0)
json.dump(back,open('tools/tally_hand/doors3/back.json','w'),ensure_ascii=False,indent=1)
print(dict(log)); print('total seated',len(done),collections.Counter(d[2] for d in done),'back',len(back),'dup',sum(1 for o in P if o.get('st')=='DUP'))
