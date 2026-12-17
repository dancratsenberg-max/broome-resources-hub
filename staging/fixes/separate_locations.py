# Dec 17 (Sarge): Dan's rule. Different phones or addresses for one organization are separate
# locations or departments, not conflicts. Keep both; fix later if one proves wrong.
import json,re,copy,sys
sys.path.insert(0,'/home/claude/pages')
P='masters/broome.json'; M=json.load(open(P)); byid={r['id']:r for r in M}
D='2026-12-17'; log=[]
def fmt(n): return f'({n[:3]} {n[3:6]}-{n[6:]})'.replace('(','',1).replace(' ',') ',1) if False else f'({n[:3]}) {n[3:6]}-{n[6:]}'
def note(r,t):
    r['verification']=(str(r.get('verification') or '')+' | ' if r.get('verification') else '')+t; r['date_checked']=D
def setf(i,f,v,why):
    r=byid[i]; r[f+'_was']=r.get(f); r[f]=v; note(r,why); log.append((i,f,v))
# 1) Records merged as duplicates that are really separate locations: restore
for i in ['P-10606','P-17111','P-24208','P-27648','P-27652']:
    r=byid[i]; r['pulled_was']=r.pop('pulled'); r['review_flag']='separate location restored Dec 17'
    note(r,'Restored: different address from the record it was merged into, so a separate location (Dan, Dec 17).'); log.append((i,'restored',r.get('address')))
# 2) Duplicates that carried a second phone: add it to the kept record
import importlib.util
spec=importlib.util.spec_from_file_location('dc','/home/claude/pages/dupcheck.py')
R=json.load(open('/tmp/duprows.json'))
for x in R:
    if not x['ph_extra'] or x['addr_diff'] or x['id']=='P-22651': continue
    k=byid[x['kept']]; extra=[fmt(n) for n in x['ph_extra'] if re.sub(r'\D','',n) not in re.sub(r'\D','',str(k.get('phone') or ''))]
    if not extra: continue
    k['phone_was']=k.get('phone'); k['phone']=(str(k.get('phone') or '').strip()+'; also '+', '.join(extra)).lstrip('; ')
    note(k,f"Second line {', '.join(extra)} kept from merged record {x['id']} (separate line/department, Dan Dec 17)."); log.append((k['id'],'phone',k['phone']))
# 3) Report rows that were written up as conflicts
setf('P-039','phone','607-217-7297 (clothing & furniture site); 607-723-7303 (Urban League main office, 88 Main St)','Both lines kept: county recycling guide (clothing site) and Urban League main office.')
setf('P-039','address','45-46 Carroll St, Binghamton, NY 13901 (clothing & furniture site; Urban League main office: 88 Main St)','County guide address for the clothing site; main office kept.')
setf('P-945','phone','607-777-2021','762-8100 is the Binghamton City School District line; BU TRIO Upward Bound office is 607-777-2021 (batch 123).')
setf('P-945','address','Binghamton University, University Union 257, Vestal, NY 13850 (program serves Binghamton High School students)','Office location per BU TRIO page (batch 123).')
setf('P-21271','phone','607-723-6493 (main line); also 607-772-6810','Both kept per Dan Dec 17; 723-6493 is the agency main line on NYSED.')
setf('P-26313','address','5 Merrick St, Binghamton, NY (Fairview also at 247 Court St)','Fairview has both sites; listed both.')
setf('P-26254','phone','607-771-8888 (option 1, 24/7); also 607-240-7291','Both warmline numbers in current county/OMH guides (batch 166).')
setf('P-1446','phone','607-772-1156; also 607-772-1157','BU list and county PDF give different last digits; both kept (batch 120s).')
setf('P-2663','address','SUNY Broome, Wales Building Room 204 (some college pages say Applied Technology 101), 907 Front St, Binghamton, NY 13905','Two rooms in college sources; both shown.')
# 4) Second-address locations
def clone(src,new_addr,why,suffix):
    r=copy.deepcopy(byid[src]); n=max(int(x['id'][2:]) for x in M)+1; r['id']=f'P-{n}'
    for k in list(r):
        if k.endswith('_was') or k in('pulled','verification'): r.pop(k)
    r['address']=new_addr; r['name']=re.sub(r'\s*$','',str(r['name']))+suffix; r['review_flag']='second location added Dec 17'
    note(r,why); r['placed_by']='Sarge'; M.append(r); byid[r['id']]=r; log.append((r['id'],'new',new_addr))
clone('P-9260','2652 Main St, Whitney Point, NY 13862','Second Whitney Point address from NYS Navigator (batch 104); listed as its own location per Dan Dec 17.',' (Main St location)')
clone('P-149','12 Mill St, Binghamton, NY 13903','SUNY Broome food list (Oct 2025) gives 12 Mill St; listed as its own location per Dan Dec 17 — confirm on next check.',' (12 Mill St listing)')
json.dump(M,open(P,'w'),ensure_ascii=False,indent=0)
for l in log: print(l)
print(len(log))
