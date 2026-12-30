#!/usr/bin/env python3
import json,re,html,os,collections
P=json.load(open('tools/tally_hand/doors2/prep.json'))
done=json.load(open('tools/tally_hand/doors2/seated.json')); seen={(d[2],d[5]) for d in done}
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
HAND={ # idx: text  (None = leave with owner)
131:SAFE+DV, 132:None, 133:SAFE+'Broome County DSS, 607-778-1100. To replace a license or ID, use NYS DMV (dmv.ny.gov).',
134:SAFE+DV+' UHS Wilson Medical Center, 607-762-2200.', 129:OVS+'.', 130:SAFE+OVS+', can help with relocation, moving and storage costs. LawNY Ithaca, 607-273-3667.',
5:"Ask your school district's McKinney-Vento homeless liaison for the letter. The NYS Education Department explains the program (nysed.gov/nonpublic-schools/mckinney-vento-homeless-education-assistance).",
6:'NYS Office of Children and Family Services has prevention information for parents (ocfs.ny.gov/main/prevention).',
11:None,12:None,58:None,66:None,83:None,205:None,206:None,260:None,
28:'Google has a form to ask that your address and personal information be taken out of search results (support.google.com).',
57:'NYS Division of Criminal Justice Services runs the registry and posts the rules (criminaljustice.ny.gov).',
329:'NYS Division of Criminal Justice Services runs the registry and posts the rules (criminaljustice.ny.gov).',
71:'NYS DEC posts ice safety guidance (dec.ny.gov).',
76:'Removing someone who lives with you goes through an eviction case in town or city court, not by changing the locks (nycourts.gov).',
77:"If a debt collector is threatening you, the NYS Attorney General's consumer helpline is 1-800-771-7755.",
97:'Do not drive through flood water. The National Weather Service explains why (weather.gov/safety/flood).',
108:'Jefferson County SPCA, Watertown, 315-782-3260.',
114:'Jefferson County DSS Adult Protective Services, 315-785-3000. Your town or city code enforcement office handles conditions that affect other units.',
117:'Ask the Jefferson County Family Court clerk how to request an extension before it runs out. '+OVS+'.',
135:'Tioga County DSS, 607-687-8300, Monday to Friday.',190:TG,201:TG,202:TG,218:TG,
193:'Tioga Opportunities Countryside Community Center, Owego, 607-687-4120.',
198:"Tioga County DSS foster care and adoption, 607-687-8300. Family & Children's Society, 607-729-6206.",
204:"Family & Children's Counseling Services (fccscounseling.org).",
207:'Tioga County Public Health lead program, 607-687-8600.',211:DV,212:DV,
219:'Tioga County Probation, 607-687-8535.',221:'The NYS Board of Parole takes victim and witness statements (parole.ny.gov).',
226:'Tioga County DSS, 607-687-8300, is the door for someone with nowhere to stay.',232:'Tioga County DSS, 607-687-8300, is the door for someone with nowhere to stay.',
233:'The FCC explains call blocking, and your phone carrier has blocking tools (fcc.gov).',
239:DV+' Ask an advocate about safety planning for your phone and accounts.',
244:'NYS Department of Health Radon Program (health.ny.gov/environmental/radiological/radon).',
255:'Tioga County DSS, 607-687-8300, is the same-day door for shelter.',258:'Tioga Opportunities Housing, 607-687-0707.',
264:'Ask the platform to take it down. StopNCII.org helps block intimate images from being shared (stopncii.org). You can also report it to local police.',
265:"Report the profile to the platform as impersonation. You can also file a report with the FBI's Internet Crime Complaint Center (ic3.gov).",
295:"Report it to local police and to the FBI's Internet Crime Complaint Center (ic3.gov).",
296:'Ask the platform to remove them. StopNCII.org helps block intimate images from spreading (stopncii.org).',
276:'Broome County Humane Society (bchumanesoc.com).',321:'Broome County Humane Society has a safekeeping program for pets (bchumanesoc.com).',385:'Broome County Humane Society (bchumanesoc.com).',
326:'NYS Department of Health AIDS Institute (health.ny.gov).',332:DHR,333:DHR,344:DHR,
362:'Disability Rights New York, 800-993-8982.',
365:'You have your own lawyer, called the Attorney for the Child. Ask them, or ask the Family Court (nycourts.gov).',
366:'Broome County DSS, 607-778-1100. Ask your caseworker or your Attorney for the Child about sibling visits.',
370:'Broome County Parks, 607-778-2193, handles memorial trees and benches.',
137:OVS+', can pay for essential property that a crime damaged or took.',138:OVS+'.',161:OVS+'.',162:OVS+' (compensation).',163:OVS+'. Crime-scene cleanup can be reimbursed.',196:OVS+'.',
123:DV, 169:'LawNY phone intake serves Tioga and takes calls in Spanish, 607-273-3667.',
19:None,170:None,172:None,7:None,
}
TLEGAL='S4072 S3564 S4066 S4067 S4069 S4070 S4071 S4073 S4091 S4092 S4093 S4095 S4096 S4100 S4101 S0768 S0772 S0782 S0783 S0789 S0796 S0832 S0866 S0867 S0926 S0927 S0929 S0933 S2283 S0190 S4094 S4090'.split()
GMAP={('tioga',s):'legal' for s in TLEGAL}
GMAP.update({('tioga','S0932'):'going-to-court',('tioga','S5541'):'going-to-court',('tioga','S0284'):'eviction',('tioga','S0298'):'eviction',('tioga','S0295'):'break-lease',('tioga','S0296'):'break-lease',
 ('tioga','S0204'):'veterans',('tioga','S4097'):'patient-rights',('tioga','S2536'):'supportive-housing',
 ('jefferson','S4469'):'military-family',('jefferson','S0296'):'break-lease'})
for s in 'S2723 S2724 S0437 S0438 S0445 S0047'.split(): GMAP[('tioga',s)]='victim-rights'
NEWQ={106:'free-things',119:'neighborhood-report',120:'hours-cut',121:'utility-shutoff',123:'abuser',124:'ssi-ssdi',125:'foster-adopt',127:'repairs-landlord',160:'legal',166:'legal',189:'disability-parking'}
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
    if not slug: bk('no guide to hang it on'); continue
    if (c,sid) in seen: o['st']='DUP'; continue
    r=seat(c,slug,o['q'],t,o['urls'],sid)
    if r=='ok': seen.add((c,sid)); done.append([i,o['id'],c,slug,o['q'],sid]); o['st']='SEATED'; log['seated']+=1
    else: bk(r)
for c in C3:
    json.dump(L[c],open(f'sites/{c}/data/situations-all.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(G[c],open(f'sites/{c}/data/situation-guides-{c}.json','w'),ensure_ascii=False,separators=(',',':'))
    json.dump(OV[c],open(f'staging/situations/{c}/guide_overrides.json','w'),ensure_ascii=False,indent=0)
json.dump(P,open('tools/tally_hand/doors2/prep.json','w'),ensure_ascii=False,indent=0)
json.dump(done,open('tools/tally_hand/doors2/seated.json','w'),ensure_ascii=False,indent=0)
json.dump(back,open('tools/tally_hand/doors2/back.json','w'),ensure_ascii=False,indent=1)
print(dict(log)); print('total seated',len(done),collections.Counter(d[2] for d in done),'back',len(back),'dup',sum(1 for o in P if o.get('st')=='DUP'))
