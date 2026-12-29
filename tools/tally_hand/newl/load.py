#!/usr/bin/env python3
# Load Tally's NEW LISTINGS sheets (Dec 29 2026) into the masters. --apply to write.
import csv,json,re,os,sys,copy
APPLY='--apply' in sys.argv; d='tools/tally_hand/newl/'
CN={'B':'broome','T':'tioga','J':'jefferson'}; PRE={'broome':'P','tioga':'TI','jefferson':'JE'}
MS={c:json.load(open(f'masters/{c}.json')) for c in CN.values()}
BYID={r['id']:(c,r) for c in MS for r in MS[c]}
FLAG=re.compile(r'741741|838255|Veterans Crisis|\b988\b|rise-ny|anewhopecenter|vacjc|\bCVAC\b|\bRISE\b|A New Hope Center|Victims Assistance Center',re.I)
flags=[]; made={c:0 for c in MS}; skipped=[]; ties={c:{} for c in MS}
def nid(c):
    n=sum(1 for r in MS[c] if re.match(PRE[c]+r'-NL\d',r['id']))+1; return f'{PRE[c]}-NL{n:04d}'
def live_names(c): return {(r.get('name') or '').strip().lower() for r in MS[c] if not r.get('pulled')}
def clean_phone(p): return p.strip() if re.search(r'\d{3}[-. )]\s?\d{3}[-. ]\d{4}|\b\d-\d-\d\b|\b[2-9]11\b',p) else ''
def add(c,rec,src_row):
    blob=json.dumps(rec,ensure_ascii=False)
    if FLAG.search(blob): flags.append((c,rec['name'],FLAG.search(blob).group(0))); return None
    if rec['name'].strip().lower() in live_names(c): skipped.append((c,rec['name'],'name already live')); return next(r['id'] for r in MS[c] if not r.get('pulled') and (r.get('name') or '').strip().lower()==rec['name'].strip().lower())
    rec['id']=nid(c); rec['county']=c.title(); rec['date_checked']='2026-12-29'; rec['added']='2026-12-29'; rec['refresh_card']=True; rec['search_refresh']=True
    rec['what']=rec['description']; MS[c].append(rec); BYID[rec['id']]=(c,rec); made[c]+=1; return rec['id']
for k,c in CN.items():
    for f in ('statefed','more','missing'):
        for row in list(csv.reader(open(d+f'{k}-{f}.csv')))[2:]:
            if len(row)<9 or not row[0].strip(): continue
            name,shelf,phone,gives,who,start,door,opn,link=[x.strip() for x in row[:9]]
            sh=[s.strip() for s in re.split(r'\s*;\s*',shelf) if s.strip() and os.path.exists(f'sites/{c}/sub/{s.strip()}.html')]
            desc=gives+((' '+opn) if opn and not re.fullmatch(r'Yes\.?|Open\.?',opn) else '')
            ap=start+((' Where to start: '+door) if door and not re.match(r'None\b',door) else '')
            add(c,{'name':name,'shelves':sh,'phone':clean_phone(phone),'address':'','hours':'','website':link.split()[0] if link else '','description':desc,'who':who,'apply':ap,'checked_url':link.split()[0] if link else '','fix_note':'Added Dec 29, 2026 from the official page.'},row)
    for row in list(csv.reader(open(d+f'{k}-places.csv')))[2:]:
        if len(row)<7 or not row[0].strip(): continue
        todo,name,phone,addr,does,where,link=[x.strip() for x in row[:7]]
        sh=[s for s in re.findall(r'Shelf: ([a-z0-9-]+--[a-z0-9-]+)',where) if os.path.exists(f'sites/{c}/sub/{s}.html')]
        qs=re.findall(r'\bS\d{4}\b',where)
        m=re.match(r'Copy ((?:P|TI|JE)-[A-Z]*\d+)',todo)
        if m:
            if m.group(1) not in BYID: skipped.append((c,name,'copy source missing '+m.group(1))); continue
            src=copy.deepcopy(BYID[m.group(1)][1])
            for kk in ('pulled','pull_reason','merged_into','id','town','county','shelves_was'): src.pop(kk,None)
            src['moved_from']=m.group(1); src['shelves']=list(dict.fromkeys((src.get('shelves') or [])+sh)) if not qs else sh or [s for s in (src.get('shelves') or []) if os.path.exists(f'sites/{c}/sub/{s}.html')]
            src['description']=src.get('description') or src.get('what') or does
            i=add(c,src,row)
        else:
            i=add(c,{'name':name,'shelves':sh,'phone':clean_phone(phone),'address':addr,'hours':'','website':link.split()[0] if link else '','description':does,'checked_url':link.split()[0] if link else '','fix_note':'Added Dec 29, 2026 from the source page.'},row)
        if i:
            for q in qs: ties[c].setdefault(q,[]).append(i)
for c in MS:
    for r in MS[c]:
        if re.match(r'(P|TI|JE)-NL',r['id']) and (not r.get('shelves') or any(re.match(r'safety-and-crisis|addiction|mental-health|emergency-shelter',x) for x in r['shelves']) or re.search(r'abus|violence|overdose|suicid|crisis|shelter|trafficking|assault|syringe|naloxone|use alone|eating',json.dumps(r),re.I)):
            print(r['id'],'|',r['name'][:70],'|',r.get('phone','')[:60],'|',[x.split('--')[-1] for x in r.get('shelves',[])])
print('made',made); print('flags',flags); print('skipped',skipped); print('ties',{c:len(v) for c,v in ties.items()})
if APPLY:
    for c in MS:
        json.dump(MS[c],open(f'masters/{c}.json','w'),indent=1,ensure_ascii=False)
        p=f'sites/{c}/data/sit-places-{c}.json'; j=json.load(open(p))
        for q,ids in ties[c].items():
            cur=j['places'].setdefault(q,[]); j['places'][q]=cur+[i for i in ids if i not in cur]
        json.dump(j,open(p,'w'),ensure_ascii=False,separators=(',',':'))
